'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createServer, loadDictionary } = require('../server');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

let server, base;
before(async () => {
  server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  base = 'http://127.0.0.1:' + server.address().port;
});
after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
});

test('dictionary provides 26 letters, each containing three distinct matching words', () => {
  const dictionary = loadDictionary();
  assert.equal(Object.keys(dictionary).length, 26);
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    assert.equal(dictionary[letter].length, 3);
    assert.equal(new Set(dictionary[letter]).size, 3);
    assert.ok(dictionary[letter].every(word => word[0].toUpperCase() === letter));
  }
});

test('invalid dictionary fails at startup', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'alphabet-'));
  try {
    const filename = path.join(dir, 'invalid.json');
    const bad = JSON.parse(JSON.stringify(loadDictionary()));
    bad.A = ['ant', 'ant', 'apple'];
    fs.writeFileSync(filename, JSON.stringify(bad));
    assert.throws(() => loadDictionary(filename), /Invalid words for letter A/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('all 26 API requests return their correct entries', async () => {
  const dictionary = loadDictionary();
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const res = await fetch(base + '/api/words/' + letter);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { letter, words: dictionary[letter] });
  }
});

test('lowercase requests work and invalid letters are rejected', async () => {
  const res = await fetch(base + '/api/words/c');
  assert.equal((await res.json()).letter, 'C');
  for (const value of ['AB', '2', '%20', '']) {
    assert.equal((await fetch(base + '/api/words/' + value)).status, 400);
  }
});

test('static assets are served with expected types and security headers', async () => {
  for (const [url, type] of [['/', 'text/html'], ['/styles.css', 'text/css'], ['/app.js', 'text/javascript']]) {
    const res = await fetch(base + url);
    assert.equal(res.status, 200);
    assert.ok(res.headers.get('content-type').startsWith(type));
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.ok((await res.text()).length > 0);
  }
});

test('missing files and unsupported methods are rejected; health check works', async () => {
  assert.equal((await fetch(base + '/data/words.json')).status, 404);
  assert.equal((await fetch(base + '/missing')).status, 404);
  const method = await fetch(base + '/api/words/A', { method: 'POST' });
  assert.equal(method.status, 405);
  assert.equal(method.headers.get('allow'), 'GET, HEAD');
  const head = await fetch(base + '/', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  assert.deepEqual(await (await fetch(base + '/health')).json(), { status: 'ok' });
});
