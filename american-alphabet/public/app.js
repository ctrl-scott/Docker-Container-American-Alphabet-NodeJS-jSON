'use strict';

const navigation = document.getElementById('alphabet');
const letterDisplay = document.getElementById('letter');
const wordsDisplay = document.getElementById('words');
const status = document.getElementById('status');
let requestNumber = 0;

async function selectLetter(letter) {
  const current = ++requestNumber;

  // Keep the active selection in step with the latest requested letter.
  for (const button of navigation.children) {
    button.setAttribute('aria-pressed', String(button.textContent === letter));
  }

  letterDisplay.textContent = letter;
  wordsDisplay.replaceChildren();
  status.textContent = 'Loading words…';

  try {
    const response = await fetch('/api/words/' + letter);
    if (!response.ok) throw new Error('Request failed.');
    const data = await response.json();
    if (current !== requestNumber) return;
    if (data.letter !== letter || !Array.isArray(data.words) || data.words.length !== 3) {
      throw new Error('Invalid response.');
    }
    const items = data.words.map(word => {
      const item = document.createElement('li');
      item.textContent = word;
      return item;
    });
    wordsDisplay.replaceChildren(...items);
    status.textContent = '';
  } catch {
    if (current !== requestNumber) return;
    status.textContent = 'Words could not be loaded. Select the letter to try again.';
  }
}

for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = letter;
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => selectLetter(letter));
  navigation.append(button);
}

selectLetter('A');
