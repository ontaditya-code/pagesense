// Vercel runs this file for /api/ask.
import { askPrompt } from '../lib/gemini.js';
import { createHandler } from '../lib/handler.js';

export const config = { maxDuration: 90 };
export const POST = createHandler(askPrompt, { needQuestion: true });
