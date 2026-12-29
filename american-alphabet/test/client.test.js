'use strict';

// Test the browser script with a small DOM test double, without a browser dependency.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { loadDictionary } = require('../server');
const script = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
const dictionary = loadDictionary();

class Element {
  constructor(tag = '') {
    this.tag = tag;
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.textContent = '';
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, listener) { this.listeners[name] = listener; }
  append(node) { this.children.push(node); }
  replaceChildren(...nodes) { this.children = nodes; }
  click() { return this.listeners.click(); }
}

function setup(fetcher) {
  const elements = Object.fromEntries(['alphabet', 'letter', 'words', 'status']
    .map(id => [id, new Element()]));
  vm.runInNewContext(script, {
    document: {
      getElementById: id => elements[id],
      createElement: tag => new Element(tag)
    },
    fetch: fetcher
  });
  return elements;
}

const responseFor = letter => ({
  ok: true,
  json: async () => ({ letter, words: dictionary[letter] })
});
const flush = () => new Promise(resolve => setImmediate(resolve));
const extract = elements => elements.words.children.map(node => node.textContent);

test('each generated button displays its letter and exactly three correct words', async () => {
  const elements = setup(async url => responseFor(url.at(-1)));
  await flush();
  assert.deepEqual(extract(elements), dictionary.A);
  assert.equal(elements.alphabet.children.length, 26);
  for (const letter of Object.keys(dictionary)) {
    const button = elements.alphabet.children.find(node => node.textContent === letter);
    await button.click();
    assert.equal(elements.letter.textContent, letter);
    assert.deepEqual(extract(elements), dictionary[letter]);
    assert.equal(button.attributes['aria-pressed'], 'true');
    assert.equal(elements.alphabet.children.filter(node =>
      node.attributes['aria-pressed'] === 'true').length, 1);
    assert.equal(elements.status.textContent, '');
  }
});

test('a slow earlier response cannot overwrite the latest selection', async () => {
  const pending = new Map();
  const elements = setup(url => new Promise(resolve => pending.set(url.at(-1), resolve)));
  pending.get('A')(responseFor('A'));
  await flush();
  const b = elements.alphabet.children[1].click();
  const c = elements.alphabet.children[2].click();
  pending.get('C')(responseFor('C'));
  await c;
  pending.get('B')(responseFor('B'));
  await b;
  assert.equal(elements.letter.textContent, 'C');
  assert.deepEqual(extract(elements), dictionary.C);
});

test('a failed request clears old words and gives retry instructions', async () => {
  const elements = setup(async url => url.endsWith('A') ? responseFor('A') : { ok: false });
  await flush();
  await elements.alphabet.children[1].click();
  assert.deepEqual(extract(elements), []);
  assert.match(elements.status.textContent, /try again/);
});
