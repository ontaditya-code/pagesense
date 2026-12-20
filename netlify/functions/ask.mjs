import { json, validate, askPrompt, generate, failure } from '../lib/gemini.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
  let body;
  try { body = await req.json(); } catch { return json({ error: 'Invalid JSON.' }, 400); }
  const v = validate(body, true);
  if (v.error) return json({ error: v.error }, 400);
  try {
    return json({ text: await generate(v, askPrompt(v)) });
  } catch (err) {
    return failure(err);
  }
};

export const config = { path: '/api/ask' };
