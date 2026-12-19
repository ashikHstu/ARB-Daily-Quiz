// The bar at the top: logo, the teacher's menu, who is logged in. The login pages don't have it.

import { $ } from '../core/dom.js';
import { html } from '../core/html.js';
import { APP_NAME } from '../settings.js';
import { session, isTeacher } from '../session.js';
import { logOut } from '../data/accounts.js';
import { runFrom } from './forms.js';

// Four bubbles of an answer sheet, one filled in.
export const logo = html`
  <svg class="logo" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="6.5" cy="6.5" r="4"/><circle cx="17.5" cy="6.5" r="4" class="logo__filled"/>
    <circle cx="6.5" cy="17.5" r="4"/><circle cx="17.5" cy="17.5" r="4"/>
  </svg>`;

const MENU = [
  { path: '/teacher', label: 'Quizzes', includes: path => path === '/teacher' || path.startsWith('/teacher/quiz') || path === '/teacher/new-quiz' },
  { path: '/teacher/students', label: 'Students', includes: path => path === '/teacher/students' },
];

export function drawHeader(openPath) {
  const bar = $('#header');
  bar.hidden = !session.user;
  if (!session.user) return;

  bar.className = `header header--${isTeacher() ? 'teacher' : 'student'}`;
  const { name, username, roll, guest } = session.profile;
  const detail = isTeacher() ? 'Teacher' : [roll && `Roll ${roll}`, guest && 'guest'].filter(Boolean).join(', ');
  bar.innerHTML = html`
    <div class="header__inner">
      <a class="brand" href="#/">${logo}${APP_NAME}</a>
      ${isTeacher() && html`
        <nav class="menu" aria-label="Main menu">
          ${MENU.map(item => html`<a class="menu__item" href="#${item.path}" ${item.includes(openPath) && html`aria-current="page"`}>${item.label}</a>`)}
        </nav>`}
      <p class="header__person"><b>${name || username}</b>${detail && html`<span>${detail}</span>`}</p>
      <button class="button button--quiet button--small" type="button" data-log-out>Log out</button>
    </div>`;
  $('[data-log-out]', bar).onclick = event => runFrom(event.currentTarget, logOut);
}
