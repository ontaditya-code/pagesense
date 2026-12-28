import { defineConfig, loadEnv } from 'vite';

// `npm run dev` runs the functions in api/ too, as Vercel does online. The key stays in this
// server process: Vite only gives browser code variables that start with VITE_.
const localApi = () => ({
  name: 'local-api',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const name = /^\/api\/(explain|ask)$/.exec(req.url)?.[1];
      if (!name) return next();
      if (req.method !== 'POST') return res.writeHead(405).end();
      try {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const { POST } = await server.ssrLoadModule(`/api/${name}.js`);
        const answer = await POST(new Request(`http://localhost${req.url}`, { method: 'POST', body: Buffer.concat(chunks) }));
        return res.writeHead(answer.status, Object.fromEntries(answer.headers)).end(await answer.text());
      } catch (err) {
        return next(err);
      }
    });
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of ['GEMINI_API_KEY', 'GEMINI_MODEL']) {
    if (env[key]) process.env[key] ??= env[key];
  }
  return { plugins: [localApi()] };
});
