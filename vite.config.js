import { defineConfig, loadEnv } from 'vite';
import netlify from '@netlify/vite-plugin';

// @netlify/vite-plugin does not read .env files itself (it uses process.env and
// variables from a linked Netlify site). So that `npm run dev` works with a local
// .env or .env.local, copy the two server-side variables into process.env here.
// They are NOT exposed to browser code: Vite only exposes VITE_-prefixed variables,
// and nothing below uses `define`.
const SERVER_ONLY = ['GEMINI_API_KEY', 'GEMINI_MODEL'];

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of SERVER_ONLY) {
    if (env[key] && !process.env[key]) process.env[key] = env[key];
  }
  return { plugins: [netlify()] };
});
