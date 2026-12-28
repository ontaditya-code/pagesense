import { GoogleGenAI } from '@google/genai';

// To add a language: add it here AND in src/modules/speech.js (LANGS).
const LANGUAGES = { en: 'English', hi: 'Hindi (Devanagari script)' };
const MAX_BASE64_CHARS = 4_000_000; // Vercel refuses requests over 4.5 MB
const MAX_OCR_CHARS = 20_000;

const SYSTEM = `You are PAGESENSE, an assistant that helps visually impaired students understand textbook pages.
Rules:
- Use only what is visible in the supplied page image and the OCR text. The OCR text is machine-generated and may contain errors; trust the image when they disagree.
- Never invent labels, numbers or facts. If something is blurry, cut off or unreadable, say it is unreadable.
- Keep "what is visible" separate from "what it probably means". Mark interpretations with words like "this suggests" or "probably".
- Do not add scientific facts that the page does not support. If the page does not contain the answer, say you cannot tell from this page.
- Use plain, simple sentences suitable for listening aloud. No tables, no markdown symbols, no emoji.`;

export const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

export function validate(body, needQuestion) {
  if (!body || typeof body !== 'object') return { error: 'Invalid request.' };
  const { data, mimeType, language = 'en', ocrText = '', question = '' } = body;
  if (typeof data !== 'string' || !data) return { error: 'No image was provided.' };
  if (data.length > MAX_BASE64_CHARS) return { error: 'The image is too large. Try a smaller image.' };
  if (!/^[A-Za-z0-9+/=]+$/.test(data)) return { error: 'The image data is invalid.' };
  if (!['image/jpeg', 'image/png'].includes(mimeType)) return { error: 'Unsupported image type.' };
  if (!Object.hasOwn(LANGUAGES, language)) return { error: 'Unsupported language.' };
  if (typeof ocrText !== 'string') return { error: 'Invalid text.' };
  if (needQuestion && (typeof question !== 'string' || !question.trim() || question.length > 500)) {
    return { error: 'Enter a question of up to 500 characters.' };
  }
  return {
    data,
    mimeType,
    language: LANGUAGES[language],
    ocrText: ocrText.slice(0, MAX_OCR_CHARS),
    question: typeof question === 'string' ? question.trim() : '',
  };
}

export const explainPrompt = (v) => `Explain this textbook page in ${v.language}.
Use exactly these plain-text section titles, each on its own line:
Page overview:
Text on the page: (a short summary)
Visuals: (describe each diagram, label, arrow, table or graph you can see, and how they connect)
What it means: (explain simply; mark interpretations as such)
Not clear or not readable: (anything you could not read or are unsure about; write "Nothing" if none)

OCR text (may contain errors):
"""
${v.ocrText || '(none)'}
"""`;

export const askPrompt = (v) => `Answer the student's question in ${v.language}, using only this page.
If the page does not give the answer, say so plainly instead of guessing.
Question: ${v.question}

OCR text (may contain errors):
"""
${v.ocrText || '(none)'}
"""`;

function makeClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw Object.assign(new Error('missing key'), { code: 'NO_KEY' });
  return new GoogleGenAI({ apiKey });
}

const BACKUP_MODEL = 'gemini-3.5-flash-lite';
const TRY_FOR = 35_000; // two tries must fit in the maxDuration set in api/

// Interactions API (Google's recommended API for new projects).
// store: false -> Google does not keep the textbook image or the answer.
// If the main model is busy, over its limit or too slow, the backup model gets one try.
// `client` and `tryFor` can be changed for tests.
export async function generate(v, prompt, client = makeClient(), tryFor = TRY_FOR) {
  const ask = async (model, extra) => {
    const interaction = await client.interactions.create({
      model,
      system_instruction: SYSTEM,
      input: [
        { type: 'image', data: v.data, mime_type: v.mimeType },
        { type: 'text', text: prompt },
      ],
      store: false,
      ...extra,
    }, { timeout_ms: tryFor, retries: { strategy: 'none' } });
    const text = interaction?.output_text;
    if (typeof text !== 'string' || !text.trim()) {
      throw Object.assign(new Error('empty'), { code: 'EMPTY' });
    }
    return text;
  };

  const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  try {
    // Less thinking gives a quicker answer, which matters to someone waiting to listen.
    return await ask(model, { generation_config: { thinking_level: 'low' } });
  } catch (err) {
    if (statusOf(err) === 401 || statusOf(err) === 403) throw err; // the key is wrong for every model
    console.error(`${model} failed, trying ${BACKUP_MODEL}:`, summary(err));
    return ask(BACKUP_MODEL);
  }
}

const statusOf = (err) => err?.status ?? err?.statusCode;
// Safe to log: never keys, images or page text.
const summary = (err) => err?.code || statusOf(err) || err?.name;

export function failure(err) {
  console.error('Gemini request failed:', summary(err));
  const status = statusOf(err);
  if (err?.code === 'NO_KEY') return json({ error: 'The server is missing GEMINI_API_KEY.' }, 500);
  if (err?.code === 'EMPTY') return json({ error: 'The AI returned no answer for this page. Try again or use a clearer image.' }, 502);
  if (status === 429) return json({ error: 'The AI service is busy or over its limit. Wait a minute and try again.' }, 429);
  if (status === 401 || status === 403) return json({ error: 'The Gemini API key was rejected. Check GEMINI_API_KEY.' }, 502);
  if (status === 404 || status === 400) {
    return json({ error: 'The AI model could not be used. Check the GEMINI_MODEL setting.' }, 502);
  }
  if (status >= 500 || /timeout|abort/i.test(err?.name)) {
    return json({ error: 'The AI service is very busy right now. Wait a minute and try again.' }, 503);
  }
  return json({ error: 'The AI service could not process this page. Try again.' }, 502);
}
