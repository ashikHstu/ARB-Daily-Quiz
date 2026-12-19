// The running quiz: one question at a time, each with its own clock.

import { $, on } from '../../core/dom.js';
import { html } from '../../core/html.js';
import { refresh } from '../../core/router.js';
import { messageFor } from '../../core/errors.js';
import { LAST_SECONDS, OPTION_LETTERS } from '../../settings.js';
import { session } from '../../session.js';
import { submitAnswers } from '../../data/submissions.js';
import { Attempt } from '../../logic/attempt.js';
import { countdown, plural } from '../../logic/format.js';
import { closeDialog, openDialog } from '../../components/dialog.js';

// Draws the quiz in `root` and returns a function that stops its clock.
export function runPlayer(root, quiz, questions) {
  const attempt = new Attempt(quiz, session.user.uid, questions.length);
  const timer = setInterval(tick, 250);

  const stop = () => {
    clearInterval(timer);
    closeDialog();
    document.body.classList.remove('is-playing');
    window.removeEventListener('beforeunload', warnBeforeLeaving);
  };

  /* ---------- one question ---------- */

  function showQuestion() {
    const question = questions[attempt.question];
    root.innerHTML = html`
      <header class="player-bar">
        <div class="player-bar__row">
          <p class="player-bar__title">${quiz.title}</p>
          <p class="player-bar__clock" role="timer" aria-label="Time left for this question"></p>
        </div>
        <div class="time-left"><span></span></div>
        <ol class="track" aria-hidden="true">${attempt.order.map((_, position) => html`<li class="track__mark track__mark--${markOf(position)}"></li>`)}</ol>
      </header>
      <section class="sheet sheet--padded question">
        <p class="question__meta">Question ${attempt.position + 1} of ${attempt.count}<span>${plural(question.marks, 'mark')}</span></p>
        <h1 class="question__text" tabindex="-1">${question.text}</h1>
        <div class="options" role="radiogroup" aria-label="Answers">
          ${question.options.map((option, i) => html`
            <label class="option">
              <input class="visually-hidden" type="radio" name="answer" value="${i}" ${attempt.answerTo(attempt.question) === i && 'checked'}>
              <span class="option__row"><span class="bubble">${OPTION_LETTERS[i]}</span><span class="option__text">${option}</span></span>
            </label>`)}
        </div>
        <div class="actions actions--apart">
          <button class="button" type="button" data-next></button>
          <button class="button button--quiet" type="button" data-clear>Clear answer</button>
        </div>
      </section>`;
    updateButtons();
    $('.question__text', root).focus({ preventScroll: true });
    window.scrollTo(0, 0);
    tick();
  }

  // For the row of marks at the top: which questions were answered, skipped or are still to come.
  function markOf(position) {
    if (position > attempt.position) return 'ahead';
    if (position === attempt.position) return 'now';
    return attempt.answerTo(attempt.order[position]) === undefined ? 'skipped' : 'answered';
  }

  function updateButtons() {
    const answered = attempt.answerTo(attempt.question) !== undefined;
    $('[data-next]', root).textContent = attempt.isLast ? 'Submit quiz' : answered ? 'Next question' : 'Skip question';
    $('[data-clear]', root).hidden = !answered;
  }

  function tick() {
    if (Date.now() >= quiz.end) return submit();
    if (attempt.timeLeft <= 0) return goOn(() => attempt.skipClosedQuestions());
    const clock = $('.player-bar__clock', root);
    clock.textContent = countdown(attempt.timeLeft);
    $('.player-bar', root).classList.toggle('is-late', attempt.timeLeft <= LAST_SECONDS * 1000);
    $('.time-left span', root).style.transform = `scaleX(${attempt.timeLeft / attempt.limit})`;
  }

  // `step` moves the attempt on: to the next question, or past everything whose time is over.
  function goOn(step = () => attempt.next()) {
    closeDialog();
    step();
    if (attempt.isOver) submit();
    else showQuestion();
  }

  async function confirmSubmit() {
    const blank = attempt.count - attempt.answeredCount;
    const confirmed = await openDialog({
      title: 'Submit your quiz?',
      body: `${blank ? `You answered ${attempt.answeredCount} of ${plural(attempt.count, 'question')}.` : 'You answered every question.'} You can’t change anything afterwards.`,
      submit: 'Submit quiz',
      cancel: 'Back to the question',
    });
    if (confirmed) goOn();
  }

  /* ---------- handing in ---------- */

  let submitting = false;

  async function submit() {
    if (submitting) return;
    submitting = true;
    stop();
    showSending();
    try {
      await submitAnswers(quiz.id, {
        uid: session.user.uid,
        name: session.profile.name || '',
        roll: session.profile.roll,
        ...attempt.result(),
      });
      attempt.forget();
      refresh();                                  // the quiz page now says the answers are in
    } catch (error) {
      console.error(error);
      submitting = false;
      showFailure(error);
    }
  }

  function showSending() {
    root.innerHTML = html`
      <section class="sheet sheet--padded cover" role="status">
        <h1>Sending your answers</h1>
        <p class="lead">Keep this page open. If your connection drops, they are sent as soon as it’s back.</p>
      </section>`;
  }

  function showFailure(error) {
    root.innerHTML = html`
      <section class="sheet sheet--padded cover" role="alert">
        <h1>Your answers weren’t sent</h1>
        <p class="lead">${reasonFor(error)} They are still saved on this device.</p>
        <div class="actions"><button class="button" type="button" data-retry>Send again</button></div>
      </section>`;
    $('[data-retry]', root).onclick = submit;
  }

  /* ---------- start ---------- */

  on(root, 'change', '[name=answer]', (event, input) => { attempt.choose(Number(input.value)); updateButtons(); });
  on(root, 'click', '[data-clear]', () => {
    attempt.clear();
    $('[name=answer]:checked', root).checked = false;
    updateButtons();
  });
  on(root, 'click', '[data-next]', () => (attempt.isLast ? confirmSubmit() : goOn()));

  if (attempt.isOver) {
    submit();                                     // the time ran out while the page was closed
    return stop;
  }
  document.body.classList.add('is-playing');
  window.addEventListener('beforeunload', warnBeforeLeaving);
  showQuestion();
  return stop;
}

const warnBeforeLeaving = event => { event.preventDefault(); event.returnValue = ''; };

const reasonFor = error => error.code === 'permission-denied'
  ? 'This quiz doesn’t accept answers from you any more. Talk to your teacher.'
  : messageFor(error);
