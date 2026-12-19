// The top of every teacher page about one quiz: its title and code, and the tabs between its pages.
// To add a page: add a line here, a screen in screens/teacher and a route in routes.js.

import { html } from '../core/html.js';
import { period } from '../logic/format.js';
import { icon } from './icons.js';
import { quizCode } from './quiz-code.js';
import { statusTag } from './quiz-status.js';

export const QUIZ_PAGES = [
  ['questions', 'Questions'],
  ['participants', 'Participants'],
  ['standings', 'Standings'],
  ['settings', 'Settings'],
];

export const quizHeader = (quiz, openPage) => html`
  <header class="quiz-head">
    <a class="back-link" href="#/teacher">${icon('back')}All quizzes</a>
    <div class="quiz-head__top">
      <div>
        <h1>${quiz.title}</h1>
        <p class="quiz-head__when">${statusTag(quiz)} ${period(quiz.start, quiz.end)}</p>
      </div>
      ${quizCode(quiz)}
    </div>
    <nav class="tabs" aria-label="Pages of this quiz">
      ${QUIZ_PAGES.map(([page, label]) => html`
        <a class="tabs__tab" href="#/teacher/quiz/${quiz.id}/${page}" ${page === openPage && html`aria-current="page"`}>${label}</a>`)}
    </nav>
  </header>`;
