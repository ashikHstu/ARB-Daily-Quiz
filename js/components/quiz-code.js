// The code of a quiz, written in boxes like the roll number on an answer sheet.

import { html } from '../core/html.js';
import { CODE_LENGTH } from '../settings.js';
import { icon } from './icons.js';
import { toast } from './toast.js';

export const quizCode = (quiz, size = '') => html`
  <span class="code-line">
    <span class="code ${size && `code--${size}`}" style="--length: ${quiz.code.length}">${quiz.code}</span>
    <button class="icon-button" type="button" data-copy="${quiz.code}" aria-label="Copy the code ${quiz.code}" title="Copy code">${icon('copy')}</button>
  </span>`;

export async function copyCode(button) {
  const code = button.dataset.copy;
  try {
    await navigator.clipboard.writeText(code);
    toast(`Copied ${code}`);
  } catch {
    toast(`This browser doesn’t allow copying here. The code is ${code}.`, 'problem');
  }
}

/* ---------- typing a code ---------- */

export const codeField = (label = 'Quiz code') => html`
  <label class="field">
    <span class="field__label">${label}</span>
    <span class="code-field" style="--length: ${CODE_LENGTH}">
      <input class="code-field__input" name="code" required minlength="${CODE_LENGTH}" maxlength="${CODE_LENGTH}"
        autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false">
    </span>
  </label>`;

export const cleanCode = text => text.toUpperCase().replace(/[^A-Z0-9]/g, '');

// A pasted code often brings spaces along, so clean it before it goes into the field.
export function cleanPastedCodes(root) {
  const input = root.querySelector('.code-field__input');
  input.addEventListener('paste', event => {
    event.preventDefault();
    input.value = cleanCode(event.clipboardData.getData('text')).slice(0, CODE_LENGTH);
  });
}
