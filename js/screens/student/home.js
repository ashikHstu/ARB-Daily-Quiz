// The student's start page: join a quiz with its code, and the quizzes joined so far.

import { $ } from '../../core/dom.js';
import { html } from '../../core/html.js';
import { go } from '../../core/router.js';
import { session } from '../../session.js';
import { findQuizByCode } from '../../data/quizzes.js';
import { joinQuiz, listJoinedQuizzes } from '../../data/participants.js';
import { bySchedule, statusOf } from '../../logic/quiz-status.js';
import { period } from '../../logic/format.js';
import { bindForm, problemBox } from '../../components/forms.js';
import { codeField, cleanCode, cleanPastedCodes } from '../../components/quiz-code.js';
import { statusTag } from '../../components/quiz-status.js';

const BUTTONS = { upcoming: 'View details', live: 'Open quiz', ended: 'View standings' };

export async function homeScreen() {
  const quizzes = (await listJoinedQuizzes(session.user.uid)).sort(bySchedule);

  return {
    title: 'Your quizzes',
    className: 'home',
    html: html`
      <section class="sheet sheet--padded home__join">
        <h1>Join a quiz</h1>
        <form>
          ${codeField('Quiz code from your teacher')}
          ${problemBox}
          <button class="button button--wide" type="submit">Join quiz</button>
        </form>
      </section>
      <section class="home__quizzes">
        <h2>Your quizzes</h2>
        ${quizzes.length
          ? html`<ul class="sheet quiz-list">${quizzes.map(quizItem)}</ul>`
          : html`<p class="empty">The quizzes you join appear here, with their standings once they end.</p>`}
      </section>`,
    mount(root) {
      cleanPastedCodes(root);
      bindForm($('form', root), async ({ code }) => {
        const quiz = await findQuizByCode(cleanCode(code));
        await joinQuiz(session.user.uid, quiz);
        return go(`/quiz/${quiz.id}`);
      });
    },
  };
}

function quizItem(quiz) {
  const status = statusOf(quiz);
  return html`
    <li class="quiz-list__item quiz-list__item--student">
      <div>
        <h3 class="quiz-list__title">${quiz.title}</h3>
        <p class="quiz-list__when">${statusTag(quiz)} ${period(quiz.start, quiz.end)}</p>
      </div>
      <a class="button button--small ${status !== 'live' && 'button--outline'}" href="#/quiz/${quiz.id}">${BUTTONS[status]}</a>
    </li>`;
}
