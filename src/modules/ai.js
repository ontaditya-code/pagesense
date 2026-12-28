// The GitHub Pages demo has no server, so there is nowhere safe to keep an AI key.
const DEMO = import.meta.env?.VITE_DEMO;

async function post(url, body) {
  if (DEMO) throw new Error('AI answers are switched off in this online demo. Reading printed text still works. To see an example explanation, choose "Try a sample page".');
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach the server. Check your internet connection and try again.');
  }
  let json = null;
  try { json = await res.json(); } catch { /* non-JSON response */ }
  if (!res.ok) throw new Error(json?.error || `The server returned an error (${res.status}).`);
  if (!json?.text) throw new Error('The AI returned an empty answer. Try again.');
  return json.text;
}

export const explainPage = (payload) => post('/api/explain', payload);
export const askPage = (payload) => post('/api/ask', payload);
