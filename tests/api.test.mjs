import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { POST as ask } from '../api/ask.js';
import { POST as explain } from '../api/explain.js';
import { GoogleGenAI } from '@google/genai';
import { askPrompt, explainPrompt, failure, generate, validate } from '../lib/gemini.js';
import { allowed } from '../lib/handler.js';
import { validateFile } from '../src/modules/upload.js';

delete process.env.GEMINI_API_KEY;
console.error = () => {};
const page = { data: 'aGVsbG8=', mimeType: 'image/jpeg', language: 'en', ocrText: 'Fig. 1' };
const post = (body) => new Request('http://localhost/api', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });

test('bad requests are refused with a clear reason', () => {
  const bad = [[null, /Invalid request/], [{}, /No image/], [{ ...page, data: '<script>' }, /invalid/], [{ ...page, data: 'a'.repeat(4_000_001) }, /too large/],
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

test('a busy, slow or missing model hands over to the backup, once', async () => {
  const models = [];
  let behave;
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    models.push(JSON.parse(body).model);
    behave(res, models.length);
  }).listen(0);
  const client = new GoogleGenAI({ apiKey: 'test', httpOptions: { baseUrl: `http://127.0.0.1:${server.address().port}` } });
  const reply = (res, status, body) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
  const answer = { id: '1', status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text: 'A leaf.' }] }] };
  const run = () => { models.length = 0; return generate(page, 'Explain', client, 500); };
  try {
    for (const first of [(res) => reply(res, 503, {}), (res) => reply(res, 429, {}), () => {}]) {
      behave = (res, n) => (n === 1 ? first(res) : reply(res, 200, answer));
      assert.equal(await run(), 'A leaf.');
      assert.deepEqual(models, ['gemini-3.8-flash', 'gemini-3.5-flash-lite']);
    }
    behave = (res) => reply(res, 503, {});
    assert.equal(failure(await run().catch((e) => e)).status, 503);
    behave = () => {}; // never answers
    assert.equal(failure(await run().catch((e) => e)).status, 503);
    behave = (res) => reply(res, 403, {});
    assert.equal(failure(await run().catch((e) => e)).status, 502);
    assert.equal(models.length, 1);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test('failures never leak details', async () => {
  for (const [err, status] of [[{ status: 429 }, 429], [{ status: 403 }, 502], [{ status: 404 }, 502], [new Error('secret'), 502], [{ code: 'NO_KEY' }, 500]]) {
    const res = failure(err);
    assert.equal(res.status, status);
    assert.doesNotMatch(await res.text(), /secret/);
  }
});

test('both functions check the JSON and the key', async () => {
  for (const handler of [ask, explain]) {
    assert.equal((await handler(post('{'))).status, 400);
    assert.equal((await handler(post({}))).status, 400);
    assert.equal((await handler(post({ ...page, question: 'Why?' }))).status, 500);
  }
});

test('each visitor gets 10 requests a minute', () => {
  for (let i = 0; i < 10; i++) assert.ok(allowed('a', i));
  assert.equal(allowed('a', 11), false);
  assert.ok(allowed('b', 11));
  assert.ok(allowed('a', 60_001));
});

test('file checks', () => {
  assert.equal(validateFile({ type: 'image/png', size: 5 }), null);
  assert.equal(validateFile({ type: 'application/pdf', size: 20 * 1024 * 1024 }), null);
  assert.match(validateFile(undefined), /No file/);
  assert.match(validateFile({ type: 'image/png', size: 0 }), /empty/);
  assert.match(validateFile({ type: 'image/gif', size: 5 }), /not supported/);
  assert.match(validateFile({ type: 'image/png', size: 11 * 1024 * 1024 }), /11\.0 MB/);
});
