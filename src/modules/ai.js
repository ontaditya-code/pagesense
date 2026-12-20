async function post(url, body) {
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
