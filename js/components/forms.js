// Shared behaviour of forms and buttons that save something.

import { $ } from '../core/dom.js';
import { html } from '../core/html.js';
import { messageFor } from '../core/errors.js';
import { toast } from './toast.js';

// A labelled input. `hint` is optional help under the field.
//   field('Full name', { name: 'name', value: student.name, required: true, maxlength: 60 })
export function field(label, { hint, ...attributes }) {
  const print = ([name, value]) => value === true ? html` ${name}` : value === false || value === undefined ? '' : html` ${name}="${value}"`;
  return html`
    <label class="field">
      <span class="field__label">${label}</span>
      <input class="input"${Object.entries(attributes).map(print)}>
      ${hint && html`<span class="field__hint">${hint}</span>`}
    </label>`;
}

// Runs work(values) when the form is sent. The button is locked meanwhile, so a double click can't
// save twice, and a problem is explained inside the form.
export function bindForm(form, work) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('[type=submit]', form);
    showProblem(form, '');
    setBusy(button, true);
    try {
      await work(readForm(form));
    } catch (error) {
      console.error(error);
      showProblem(form, messageFor(error));
    } finally {
      setBusy(button, false);
    }
  });
}

// The same protection for a button outside a form. Problems appear as a toast.
export async function runFrom(button, work) {
  setBusy(button, true);
  try {
    await work();
  } catch (error) {
    console.error(error);
    toast(messageFor(error), 'problem');
  } finally {
    setBusy(button, false);
  }
}

function readForm(form) {
  const values = Object.fromEntries(new FormData(form));
  for (const name in values) if (form.elements[name].type !== 'password') values[name] = values[name].trim();
  return values;
}

function setBusy(button, busy) {
  button.disabled = busy;
  button.classList.toggle('is-busy', busy);
}

function showProblem(form, message) {
  const box = $('.form__problem', form);
  box.textContent = message;
  box.hidden = !message;
}

// Put this above the buttons of every form that uses bindForm.
export const problemBox = html`<p class="form__problem" role="alert" hidden></p>`;
