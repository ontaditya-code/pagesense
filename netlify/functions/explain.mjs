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

// The rate limit protects the Gemini bill: 10 requests a minute for each visitor.
export const config = {
  path: '/api/explain',
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
