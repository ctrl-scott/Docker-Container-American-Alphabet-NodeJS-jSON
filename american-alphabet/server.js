'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const dictionaryPath = path.join(__dirname, 'data', 'words.json');

function loadDictionary(filename = dictionaryPath) {
  const data = JSON.parse(fs.readFileSync(filename, 'utf8'));
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).length !== alphabet.length) {
    throw new Error('Dictionary must contain exactly 26 letter keys.');
  }
  for (const letter of alphabet) {
    const words = data[letter];
    if (!Array.isArray(words) || words.length !== 3 ||
        words.some(word => typeof word !== 'string' ||
          !/^[a-z]+(?:-[a-z]+)*$/.test(word) ||
          word[0].toUpperCase() !== letter) ||
        new Set(words).size !== 3) {
      throw new Error('Invalid words for letter ' + letter + '.');
    }
    Object.freeze(words);
  }
  return Object.freeze(data);
}

function createServer() {
  const dictionary = loadDictionary();
  // Only these exact public paths are served; no arbitrary file access.
  const assets = new Map([
    ['/', ['index.html', 'text/html; charset=utf-8']],
    ['/index.html', ['index.html', 'text/html; charset=utf-8']],
    ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
    ['/app.js', ['app.js', 'text/javascript; charset=utf-8']]
  ].map(([url, [filename, type]]) => [
    url, { body: fs.readFileSync(path.join(__dirname, 'public', filename)), type }
  ]));

  return http.createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy',
      "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    res.setHeader('Cache-Control', 'no-store');

    const send = (status, type, body) => {
      const bytes = Buffer.isBuffer(body) ? body : Buffer.from(body);
      res.writeHead(status, { 'Content-Type': type, 'Content-Length': bytes.length });
      res.end(req.method === 'HEAD' ? undefined : bytes);
    };
    const json = (status, body) =>
      send(status, 'application/json; charset=utf-8', JSON.stringify(body));

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      return json(405, { error: 'Method not allowed.' });
    }

    let pathname;
    try {
      pathname = new URL(req.url, 'http://localhost').pathname;
    } catch {
      return json(400, { error: 'Invalid request.' });
    }

    if (pathname === '/health') return json(200, { status: 'ok' });

    if (pathname.startsWith('/api/words/')) {
      const requested = pathname.slice('/api/words/'.length);
      if (!/^[a-zA-Z]$/.test(requested)) {
        return json(400, { error: 'Select one letter from A to Z.' });
      }
      const letter = requested.toUpperCase();
      return json(200, { letter, words: dictionary[letter] });
    }

    const asset = assets.get(pathname);
    if (asset) return send(200, asset.type, asset.body);
    return json(404, { error: 'Not found.' });
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || '0.0.0.0';
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }
  const server = createServer();
  server.listen(port, host, () => console.log('Alphabet server listening on ' + host + ':' + port));

  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

module.exports = { createServer, loadDictionary };
