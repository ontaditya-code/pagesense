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

// The rate limit protects the Gemini bill: 10 requests a minute for each visitor.
export const config = {
  path: '/api/ask',
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
