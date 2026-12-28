// What /api/explain and /api/ask have in common.
import { failure, generate, json, validate } from './gemini.js';

const MINUTE = 60_000;
const PER_MINUTE = 10;
const recent = new Map();

/** Protects the Gemini bill. It is kept in memory, so it resets when the server restarts. */
export function allowed(visitor, now = Date.now()) {
  for (const [key, times] of recent) if (now - times.at(-1) >= MINUTE) recent.delete(key);
  const times = (recent.get(visitor) ?? []).filter((t) => now - t < MINUTE);
  if (times.length >= PER_MINUTE) return false;
  recent.set(visitor, [...times, now]);
  return true;
}

export const createHandler = (prompt, { needQuestion }) => async (req) => {
  let body;
  try { body = await req.json(); } catch { return json({ error: 'Invalid JSON.' }, 400); }
  const v = validate(body, needQuestion);
  if (v.error) return json({ error: v.error }, 400);
  // Vercel sets this header itself, so visitors cannot fake it.
  if (!allowed(req.headers.get('x-forwarded-for') ?? 'unknown')) {
    return json({ error: 'Too many requests. Wait a minute and try again.' }, 429);
  }
  try {
    return json({ text: await generate(v, prompt(v)) });
  } catch (err) {
    return failure(err);
  }
};
