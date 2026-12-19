// The teacher's start page: every quiz, grouped into live, upcoming and ended.

import { $$, countDownTo, on } from '../../core/dom.js';
import { html } from '../../core/html.js';
import { refresh } from '../../core/router.js';
import { listQuizzes, deleteQuiz } from '../../data/quizzes.js';
import { countSubmissions } from '../../data/submissions.js';
import { bySchedule, statusOf } from '../../logic/quiz-status.js';
import { countdown, period, plural, roughly } from '../../logic/format.js';
import { icon } from '../../components/icons.js';
import { openDialog } from '../../components/dialog.js';
import { toast } from '../../components/toast.js';
import { quizCode, copyCode } from '../../components/quiz-code.js';
import { QUIZ_PAGES } from '../../components/quiz-header.js';

export async function dashboardScreen() {
  const quizzes = (await listQuizzes()).sort(bySchedule);
  const counts = await countHandedIn(quizzes);

  const group = status => quizzes.filter(quiz => statusOf(quiz) === status);
  const live = group('live'), upcoming = group('upcoming'), ended = group('ended');

  return {
    title: 'Quizzes',
    html: html`
      <header class="page-head">
        <h1>Quizzes</h1>
        <a class="button" href="#/teacher/new-quiz">${icon('plus')}New quiz</a>
      </header>
      ${!quizzes.length && html`
        <div class="empty">
          <h2>No quizzes yet</h2>
          <p>Create a quiz, add its questions, then give your students the code.</p>
        </div>`}
      ${live.map(quiz => liveQuiz(quiz, counts.get(quiz.id)))}
      ${section('Upcoming', upcoming, quiz => html`Starts in ${roughly(quiz.start - Date.now())}`)}
      ${section('Ended', ended, quiz => counts.has(quiz.id) && `${counts.get(quiz.id)} submitted`)}`,

    mount(root) {
      on(root, 'click', '[data-copy]', (event, button) => copyCode(button));
      on(root, 'click', '[data-delete]', async (event, button) => {
        const quiz = quizzes.find(item => item.id === button.dataset.delete);
        if (await askToDelete(quiz)) { toast(`${quiz.title} was deleted`); refresh(); }
      });

      const stops = $$('[data-ends]', root).map(clock =>
        countDownTo(Number(clock.dataset.ends), left => { clock.textContent = countdown(left); }, refresh));
      if (upcoming.length) stops.push(countDownTo(upcoming[0].start, () => {}, refresh));
      return () => stops.forEach(stop => stop());
    },
  };
}

// How many students handed in each quiz that has started. Leaves out what can't be counted.
async function countHandedIn(quizzes) {
  const started = quizzes.filter(quiz => statusOf(quiz) !== 'upcoming');
  const counts = new Map();
  await Promise.all(started.map(async quiz => {
    try { counts.set(quiz.id, await countSubmissions(quiz.id)); } catch (error) { console.warn(error); }
  }));
  return counts;
}

const askToDelete = quiz => openDialog({
  title: `Delete ${quiz.title}?`,
  body: 'This removes the quiz, its questions and everything students handed in. It can’t be undone.',
  submit: 'Delete quiz',
  danger: true,
  work: () => deleteQuiz(quiz.id),
});

/* ---------- pieces of the page ---------- */

const liveQuiz = (quiz, count) => html`
  <section class="sheet live" aria-label="Live now">
    <p class="live__band"><b>Live now</b><span><span class="live__clock" data-ends="${quiz.end}"></span> left</span></p>
    <div class="live__body">
      <div>
        <h2 class="live__title"><a href="#/teacher/quiz/${quiz.id}/participants">${quiz.title}</a></h2>
        <p>${period(quiz.start, quiz.end)}</p>
        ${count !== undefined && html`<p>${plural(count, 'student has', 'students have')} submitted</p>`}
      </div>
      ${quizCode(quiz, 'large')}
    </div>
    ${quizLinks(quiz)}
  </section>`;

const section = (title, quizzes, note) => quizzes.length > 0 && html`
  <section class="section">
    <h2>${title}</h2>
    <ul class="sheet quiz-list">
      ${quizzes.map(quiz => html`
        <li class="quiz-list__item">
          <h3 class="quiz-list__title"><a href="#/teacher/quiz/${quiz.id}/${statusOf(quiz) === 'ended' ? 'standings' : 'questions'}">${quiz.title}</a></h3>
          <p class="quiz-list__when">${period(quiz.start, quiz.end)}<span>${note(quiz)}</span></p>
          ${quizCode(quiz, 'small')}
          ${quizLinks(quiz)}
        </li>`)}
    </ul>
  </section>`;

const quizLinks = quiz => html`
  <div class="quiz-links">
    ${QUIZ_PAGES.map(([page, label]) => html`<a class="button button--quiet button--small" href="#/teacher/quiz/${quiz.id}/${page}">${label}</a>`)}
    <span class="quiz-links__end">
      ${statusOf(quiz) === 'ended' && html`<a class="button button--quiet button--small" href="#/teacher/new-quiz?copy=${quiz.id}">Reuse</a>`}
      <button class="button button--quiet button--small button--red" type="button" data-delete="${quiz.id}" aria-label="Delete ${quiz.title}">Delete</button>
    </span>
  </div>`;
