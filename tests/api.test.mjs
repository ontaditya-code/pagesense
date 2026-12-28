import assert from 'node:assert/strict';
import test from 'node:test';
import ask from '../netlify/functions/ask.mjs';
import explain from '../netlify/functions/explain.mjs';
import { askPrompt, explainPrompt, failure, generate, validate } from '../netlify/lib/gemini.mjs';
import { validateFile } from '../src/modules/upload.js';

delete process.env.GEMINI_API_KEY;
console.error = () => {};
const page = { data: 'aGVsbG8=', mimeType: 'image/jpeg', language: 'en', ocrText: 'Fig. 1' };
const post = (body) => new Request('http://localhost/api', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });

test('bad requests are refused with a clear reason', () => {
  const bad = [[null, /Invalid request/], [{}, /No image/], [{ ...page, data: '<script>' }, /invalid/], [{ ...page, data: 'a'.repeat(4_500_001) }, /too large/],
    [{ ...page, mimeType: 'image/svg+xml' }, /image type/], [{ ...page, language: 'toString' }, /language/], [{ ...page, ocrText: 5 }, /text/]];
  for (const [body, reason] of bad) assert.match(validate(body, false).error, reason);
  for (const question of ['', '   ', 'x'.repeat(501), 5]) assert.match(validate({ ...page, question }, true).error, /question/);
});

test('good requests are cleaned up and reach the prompt', () => {
  const v = validate({ ...page, language: 'hi', ocrText: 'x'.repeat(30_000), question: ' What is A? ' }, true);
  assert.equal(v.ocrText.length, 20_000);
  assert.match(askPrompt(v), /Hindi[\s\S]*Question: What is A\?/);
  assert.match(explainPrompt({ ...v, ocrText: '' }), /\(none\)/);
});

test('Gemini gets the page and is told not to store it', async () => {
  let sent;
  const client = { interactions: { create: async (r) => { sent = r; return { output_text: 'A leaf.' }; } } };
  assert.equal(await generate(validate(page, false), 'Explain', client), 'A leaf.');
  assert.equal(sent.store, false);
  assert.deepEqual(sent.input.map((i) => i.type), ['image', 'text']);
  client.interactions.create = async () => ({ output_text: ' ' });
  await assert.rejects(generate(page, 'Explain', client), { code: 'EMPTY' });
});

test('failures never leak details', async () => {
  for (const [err, status] of [[{ status: 429 }, 429], [{ status: 403 }, 502], [{ status: 404 }, 502], [new Error('secret'), 502], [{ code: 'NO_KEY' }, 500]]) {
    const res = failure(err);
    assert.equal(res.status, status);
    assert.doesNotMatch(await res.text(), /secret/);
  }
});

test('both functions check the method, the JSON and the key', async () => {
  for (const handler of [ask, explain]) {
    assert.equal((await handler(new Request('http://localhost/api'))).status, 405);
    assert.equal((await handler(post('{'))).status, 400);
    assert.equal((await handler(post({}))).status, 400);
    assert.equal((await handler(post({ ...page, question: 'Why?' }))).status, 500);
  }
});

test('file checks', () => {
  assert.equal(validateFile({ type: 'image/png', size: 5 }), null);
  assert.equal(validateFile({ type: 'application/pdf', size: 20 * 1024 * 1024 }), null);
  assert.match(validateFile(undefined), /No file/);
  assert.match(validateFile({ type: 'image/png', size: 0 }), /empty/);
  assert.match(validateFile({ type: 'image/gif', size: 5 }), /not supported/);
  assert.match(validateFile({ type: 'image/png', size: 11 * 1024 * 1024 }), /11\.0 MB/);
});
