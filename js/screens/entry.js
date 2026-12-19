// Log in, create an account, or join as a guest: three screens with one layout.

import { $ } from '../core/dom.js';
import { html } from '../core/html.js';
import { go, goHome } from '../core/router.js';
import { APP_NAME, SHEET_WORDS } from '../settings.js';
import { session, startSession, takeNotice } from '../session.js';
import { logIn, register, enterAsGuest } from '../data/accounts.js';
import { findQuizByCode } from '../data/quizzes.js';
import { joinQuiz } from '../data/participants.js';
import { answerSheet } from '../components/answer-sheet.js';
import { bindForm, field, problemBox } from '../components/forms.js';
import { codeField, cleanCode, cleanPastedCodes } from '../components/quiz-code.js';
import { logo } from '../components/header.js';

const TABS = [['/login', 'Log in'], ['/register', 'Create account'], ['/guest', 'Join as guest']];

const nameField = field('Full name', { name: 'name', required: true, maxlength: 60, autocomplete: 'name' });
const rollField = field('Roll', { name: 'roll', required: true, maxlength: 20, autocomplete: 'off' });
const emailField = field('Email', { name: 'email', type: 'email', required: true, autocomplete: 'email' });

/* ---------- the three screens ---------- */

export const loginScreen = () => entryScreen({
  path: '/login',
  title: 'Log in',
  fields: html`
    ${emailField}
    ${field('Password', { name: 'password', type: 'password', required: true, autocomplete: 'current-password' })}`,
  button: 'Log in',
  async work(values) {
    await startSession(() => logIn(values));
    return goHome();
  },
});

export const registerScreen = () => entryScreen({
  path: '/register',
  title: 'Create account',
  fields: html`
    <div class="field-pair">${nameField}${rollField}</div>
    ${emailField}
    ${field('Password', { name: 'password', type: 'password', required: true, minlength: 6, autocomplete: 'new-password', hint: 'At least 6 characters' })}`,
  button: 'Create account',
  async work(values) {
    await startSession(() => register(values));
    return goHome();
  },
});

export const guestScreen = () => entryScreen({
  path: '/guest',
  title: 'Join as guest',
  fields: html`
    <p class="lead">No account needed. Your name and roll appear in the standings.</p>
    <div class="field-pair">${nameField}${rollField}</div>
    ${codeField()}`,
  button: 'Join quiz',
  async work({ name, roll, code }) {
    await startSession(() => enterAsGuest({ name, roll }));
    const quiz = await findQuizByCode(cleanCode(code));
    await joinQuiz(session.user.uid, quiz);
    return go(`/quiz/${quiz.id}`);
  },
  mount: cleanPastedCodes,
});

/* ---------- the layout ---------- */

let sheetDrawn = false;         // the bubbles fill in once, not again on every tab

function entryScreen({ path, title, fields, button, work, mount }) {
  const notice = takeNotice();
  const drawing = !sheetDrawn && 'is-drawing';
  sheetDrawn = true;

  return {
    title,
    className: 'entry',
    html: html`
      <section class="entry__form">
        <p class="brand">${logo}${APP_NAME}</p>
        ${notice && html`<p class="notice">${notice}</p>`}
        <nav class="tabs" aria-label="Ways to enter">
          ${TABS.map(([tabPath, label]) => html`<a class="tabs__tab" href="#${tabPath}" ${tabPath === path && html`aria-current="page"`}>${label}</a>`)}
        </nav>
        <h1 class="visually-hidden">${title}</h1>
        <form>
          ${fields}
          ${problemBox}
          <button class="button button--wide" type="submit">${button}</button>
        </form>
      </section>
      <div class="entry__sheet ${drawing}">
        ${answerSheet(SHEET_WORDS, 'answer-sheet--tall')}
        ${answerSheet([SHEET_WORDS.join(' ')], 'answer-sheet--wide')}
      </div>`,
    mount(root) {
      bindForm($('form', root), work);
      mount?.(root);
    },
  };
}
