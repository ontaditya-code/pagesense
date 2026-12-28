// Vercel runs this file for /api/explain.
import { explainPrompt } from '../lib/gemini.js';
import { createHandler } from '../lib/handler.js';

export const config = { maxDuration: 90 };
export const POST = createHandler(explainPrompt, { needQuestion: false });
