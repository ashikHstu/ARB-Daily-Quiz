// Create a quiz, or change the settings of one: title, times, marking.

import { $ } from '../../core/dom.js';
import { html } from '../../core/html.js';
import { Problem } from '../../core/errors.js';
import { go, goHome } from '../../core/router.js';
import { DEFAULT_PENALTY, DEFAULT_SECONDS_PER_QUESTION } from '../../settings.js';
import { createQuiz, getQuiz, listQuizzes, updateQuiz } from '../../data/quizzes.js';
import { statusOf } from '../../logic/quiz-status.js';
import { day, inputDateTime } from '../../logic/format.js';
import { bindForm, field, problemBox } from '../../components/forms.js';
import { copyCode } from '../../components/quiz-code.js';
import { icon } from '../../components/icons.js';
import { quizHeader } from '../../components/quiz-header.js';
import { toast } from '../../components/toast.js';

/* ---------- the two screens ---------- */

export async function newQuizScreen({ copy = '' }) {
  const ended = (await listQuizzes()).filter(quiz => statusOf(quiz) === 'ended');

  return {
    title: 'New quiz',
    className: 'screen--reading',
    html: html`
      <a class="back-link" href="#/teacher">${icon('back')}All quizzes</a>
      <h1>New quiz</h1>
      <form class="sheet sheet--padded">
        ${ended.length > 0 && html`
          <label class="field">
            <span class="field__label">Copy questions from an ended quiz</span>
            <select class="input" name="copyFrom">
              <option value="">Start without questions</option>
              ${ended.map(quiz => html`<option value="${quiz.id}" ${quiz.id === copy && 'selected'}>${quiz.title} (${day(quiz.end)})</option>`)}
            </select>
          </label>`}
        ${quizFields()}
        ${problemBox}
        <div class="actions">
          <button class="button" type="submit">Create quiz</button>
          <a class="button button--outline" href="#/teacher">Cancel</a>
        </div>
      </form>`,
    mount(root) {
      const form = $('form', root);
      bindPenalty(form);

      const fillFromCopy = () => {
        const source = ended.find(quiz => quiz.id === form.elements.copyFrom.value);
        if (!source) return;
        form.elements.title.value = `${source.title} (copy)`;
        form.elements.seconds.value = source.secondsPerQuestion;
        form.elements.negative.checked = source.negative;
        form.elements.penalty.value = source.penalty || DEFAULT_PENALTY;
        showPenalty(form);
      };
      form.elements.copyFrom?.addEventListener('change', fillFromCopy);
      if (copy && ended.length) fillFromCopy();

      bindForm(form, async values => {
        const quizId = await createQuiz(readQuiz(values), values.copyFrom);
        return go(`/teacher/quiz/${quizId}/questions`);
      });
    },
  };
}

export async function quizSettingsScreen({ quizId }) {
  const quiz = await getQuiz(quizId);

  return {
    title: `Settings of ${quiz.title}`,
    html: html`
      ${quizHeader(quiz, 'settings')}
      <form class="sheet sheet--padded sheet--form">
        ${quizFields(quiz)}
        ${problemBox}
        <div class="actions">
          <button class="button" type="submit">Save settings</button>
        </div>
      </form>`,
    mount(root) {
      const form = $('form', root);
      bindPenalty(form);
      $('[data-copy]', root).onclick = event => copyCode(event.currentTarget);
      bindForm(form, async values => {
        await updateQuiz(quizId, readQuiz(values));
        toast('Settings saved');
        return goHome();
      });
    },
  };
}

/* ---------- the form ---------- */

const quizFields = (quiz = {}) => html`
  ${field('Title', { name: 'title', value: quiz.title || '', required: true, maxlength: 120 })}
  <div class="field-pair">
    ${field('Opens', { name: 'start', type: 'datetime-local', value: quiz.start ? inputDateTime(quiz.start) : '', required: true })}
    ${field('Closes', { name: 'end', type: 'datetime-local', value: quiz.end ? inputDateTime(quiz.end) : '', required: true })}
  </div>
  ${field('Seconds per question', { name: 'seconds', type: 'number', value: quiz.secondsPerQuestion || DEFAULT_SECONDS_PER_QUESTION, min: 10, max: 600, required: true, hint: 'From 10 to 600. Students see one question at a time.' })}
  <label class="check">
    <input type="checkbox" name="negative" ${quiz.negative && 'checked'}>
    <span>Take marks off for wrong answers</span>
  </label>
  <div data-penalty>
    ${field('Marks off per wrong answer', { name: 'penalty', type: 'number', value: quiz.penalty || DEFAULT_PENALTY, min: 0, step: 0.01, required: true })}
  </div>`;

function bindPenalty(form) {
  form.elements.negative.addEventListener('change', () => showPenalty(form));
  showPenalty(form);
}

function showPenalty(form) {
  const on = form.elements.negative.checked;
  $('[data-penalty]', form).hidden = !on;
  form.elements.penalty.disabled = !on;
}

function readQuiz(values) {
  const quiz = {
    title: values.title,
    start: new Date(values.start).getTime(),
    end: new Date(values.end).getTime(),
    secondsPerQuestion: Number(values.seconds),
    negative: values.negative === 'on',
    penalty: Number(values.penalty) || 0,
  };
  if (quiz.end <= quiz.start) throw new Problem('The quiz closes before it opens. Check the two times.');
  return quiz;
}
