// A short message at the bottom of the screen.   toast('Saved')   toast('...', 'problem')

import { $ } from '../core/dom.js';

let timer;

export function toast(message, kind = 'done') {
  const box = $('#toast');
  box.textContent = message;
  box.className = `toast toast--${kind} is-open`;
  clearTimeout(timer);
  timer = setTimeout(() => box.classList.remove('is-open'), kind === 'problem' ? 7000 : 3500);
}
