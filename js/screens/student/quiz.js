// One quiz, as a student sees it. What it shows depends on where the quiz and the student stand:
// not started yet, ready to start, running, handed in, banned. Ended quizzes open their standings.

import { $, countDownTo } from '../../core/dom.js';
import { html } from '../../core/html.js';
import { redirect, refresh } from '../../core/router.js';
import { session } from '../../session.js';
import { getQuiz, getQuestions } from '../../data/quizzes.js';
import { hasSubmitted } from '../../data/submissions.js';
import { isBanned, markStarted } from '../../data/participants.js';
import { Problem } from '../../core/errors.js';
import { hasAttempt } from '../../logic/attempt.js';
import { statusOf } from '../../logic/quiz-status.js';
import { countdown, dateTime } from '../../logic/format.js';
import { runFrom } from '../../components/forms.js';
import { runPlayer } from './player.js';

export async function quizScreen({ quizId }) {
  const uid = session.user.uid;
  const quiz = await getQuiz(quizId);

  if (await isBanned(quizId, uid)) return bannedView(quiz);
  if (statusOf(quiz) === 'ended') return redirect(`/quiz/${quizId}/standings`);
  if (await hasSubmitted(quizId, uid)) return submittedView(quiz);
  if (statusOf(quiz) === 'upcoming') return upcomingView(quiz);
  if (hasAttempt(quizId, uid)) return runningView(quiz, await loadQuestions(quiz));
  return readyView(quiz);
}

async function loadQuestions(quiz) {
  let questions;
  try {
    questions = await getQuestions(quiz.id);
  } catch (error) {
    if (error.code !== 'permission-denied') throw error;
    throw new Problem('The questions aren’t available to you yet. If the quiz should have started, check that the date and time on this device are right.');
  }
  if (!questions.length) throw new Problem('This quiz has no questions yet. Tell your teacher.');
  return questions;
}

/* ---------- the views ---------- */

const view = (quiz, content, mount) => ({
  title: quiz.title,
  className: 'screen--reading',
  html: html`<section class="sheet sheet--padded cover">${content}</section>`,
  mount,
});

const facts = quiz => html`
  <dl class="facts">
    <div><dt>Opens</dt><dd>${dateTime(quiz.start)}</dd></div>
    <div><dt>Closes</dt><dd>${dateTime(quiz.end)}</dd></div>
    <div><dt>Time per question</dt><dd>${quiz.secondsPerQuestion} seconds</dd></div>
    <div><dt>Wrong answer</dt><dd>${quiz.negative ? `−${quiz.penalty} marks` : 'No marks lost'}</dd></div>
  </dl>`;

const homeLink = html`<a class="button button--outline" href="#/">Your quizzes</a>`;

const upcomingView = quiz => view(quiz, html`
  <h1>${quiz.title}</h1>
  <p class="cover__label">Starts in</p>
  <p class="cover__clock" role="timer"></p>
  ${facts(quiz)}
  <div class="actions">${homeLink}</div>`,
  root => countDownTo(quiz.start, left => { $('.cover__clock', root).textContent = countdown(left); }, refresh));

const readyView = quiz => view(quiz, html`
  <h1>${quiz.title}</h1>
  ${facts(quiz)}
  <ul class="rules">
    <li>You see one question at a time and can’t go back to it.</li>
    <li>The clock keeps running if you leave or reload the page.</li>
    <li>When the quiz closes, what you have answered so far is handed in.</li>
  </ul>
  <div class="actions">
    <button class="button" type="button" data-start>Start quiz</button>
    ${homeLink}
  </div>`,
  root => {
    let stop = null;
    $('[data-start]', root).onclick = event => runFrom(event.currentTarget, async () => {
      const questions = await loadQuestions(quiz);
      markStarted(session.user.uid, quiz.id);
      stop = runPlayer(root, quiz, questions);
    });
    return () => stop?.();
  });

const runningView = (quiz, questions) => ({
  title: quiz.title,
  className: 'screen--reading',
  html: html``,
  mount: root => runPlayer(root, quiz, questions),
});

const submittedView = quiz => view(quiz, html`
  <h1>Your answers are in</h1>
  <p class="lead">The standings of <b>${quiz.title}</b> open when the quiz closes, ${dateTime(quiz.end)}.</p>
  <p class="cover__label">Closes in</p>
  <p class="cover__clock" role="timer"></p>
  <div class="actions">${homeLink}</div>`,
  root => countDownTo(quiz.end, left => { $('.cover__clock', root).textContent = countdown(left); }, refresh));

const bannedView = quiz => view(quiz, html`
  <h1>You can’t open this quiz</h1>
  <p class="lead">Your teacher has banned you from <b>${quiz.title}</b>. If you think that’s a mistake, talk to them.</p>
  <div class="actions">${homeLink}</div>`);
