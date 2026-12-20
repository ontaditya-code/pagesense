import { json, validate, explainPrompt, generate, failure } from '../lib/gemini.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
  let body;
  try { body = await req.json(); } catch { return json({ error: 'Invalid JSON.' }, 400); }
  const v = validate(body, false);
  if (v.error) return json({ error: v.error }, 400);
  try {
    return json({ text: await generate(v, explainPrompt(v)) });
  } catch (err) {
    return failure(err);
  }
};

export const config = { path: '/api/explain' };
