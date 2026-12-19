// The questions of a quiz: add, edit and delete them, and mark the right answer.

import { $, on } from '../../core/dom.js';
import { html } from '../../core/html.js';
import { OPTION_LETTERS } from '../../settings.js';
import { getQuiz, getQuestionsWithAnswers, saveQuestions } from '../../data/quizzes.js';
import { statusOf } from '../../logic/quiz-status.js';
import { totalMarks } from '../../logic/scoring.js';
import { minutes, plural } from '../../logic/format.js';
import { openDialog } from '../../components/dialog.js';
import { bindForm, field, problemBox } from '../../components/forms.js';
import { copyCode } from '../../components/quiz-code.js';
import { quizHeader } from '../../components/quiz-header.js';
import { toast } from '../../components/toast.js';

const NEW_QUESTION = { text: '', options: ['', '', '', ''], marks: 1, correct: null };

export async function questionsScreen({ quizId }) {
  let [quiz, questions] = await Promise.all([getQuiz(quizId), getQuestionsWithAnswers(quizId)]);
  let editing = null;                    // index of the question in the form, or null for a new one

  return {
    title: `Questions of ${quiz.title}`,
    html: html`
      ${quizHeader(quiz, 'questions')}
      ${statusOf(quiz) !== 'upcoming' && html`
        <p class="notice">This quiz has already started. Changing questions or answers now changes the marks of students who have submitted.</p>`}
      <div class="questions">
        <section class="questions__list"></section>
        <section class="questions__form"></section>
      </div>`,

    mount(root) {
      const drawList = () => { $('.questions__list', root).innerHTML = questionList(questions, quiz); };
      const drawForm = () => {
        $('.questions__form', root).innerHTML = questionForm(editing === null ? NEW_QUESTION : questions[editing], editing);
        bindForm($('form', root), saveQuestion);
      };
      const edit = index => { editing = index; drawForm(); $('[name=text]', root).focus(); };

      // Shows the new list only after the database has it.
      const save = async changed => { await saveQuestions(quizId, changed); questions = changed; };

      async function saveQuestion(values) {
        const question = {
          text: values.text,
          options: OPTION_LETTERS.map((_, i) => values[`option${i}`]),
          marks: Number(values.marks),
          correct: Number(values.correct),
        };
        const isNew = editing === null;
        await save(isNew ? [...questions, question] : questions.map((old, i) => (i === editing ? question : old)));
        toast(isNew ? `Question ${questions.length} added` : `Question ${editing + 1} saved`);
        drawList();
        edit(null);
      }

      async function deleteQuestion(index) {
        const deleted = await openDialog({
          title: `Delete question ${index + 1}?`,
          body: html`<p class="quote">${questions[index].text}</p>`,
          submit: 'Delete question',
          danger: true,
          work: () => save(questions.filter((_, i) => i !== index)),
        });
        if (!deleted) return;
        toast(`Question ${index + 1} deleted`);
        editing = null;
        drawList();
        drawForm();
      }

      $('[data-copy]', root).onclick = event => copyCode(event.currentTarget);
      on(root, 'click', '[data-edit]', (event, button) => edit(Number(button.dataset.edit)));
      on(root, 'click', '[data-delete]', (event, button) => deleteQuestion(Number(button.dataset.delete)));
      on(root, 'click', '[data-cancel]', () => edit(null));
      drawList();
      drawForm();
    },
  };
}

const questionList = (questions, quiz) => questions.length
  ? html`
    <p class="questions__sum">${plural(questions.length, 'question')}, ${plural(totalMarks(questions), 'mark')}, ${minutes(questions.length * quiz.secondsPerQuestion)} in total</p>
    <ol class="sheet paper">
      ${questions.map((question, index) => html`
        <li class="paper__question">
          <div class="paper__head">
            <p class="paper__text">${question.text}</p>
            <span class="paper__marks">${plural(question.marks, 'mark')}</span>
          </div>
          <ul class="paper__options">
            ${question.options.map((option, i) => html`
              <li class="${i === question.correct && 'is-right'}">
                <span class="bubble bubble--small">${OPTION_LETTERS[i]}</span><span>${option}</span>
                ${i === question.correct && html`<span class="visually-hidden">(right answer)</span>`}
              </li>`)}
          </ul>
          <div class="paper__actions">
            <button class="button button--quiet button--small" type="button" data-edit="${index}" aria-label="Edit question ${index + 1}">Edit</button>
            <button class="button button--quiet button--small button--red" type="button" data-delete="${index}" aria-label="Delete question ${index + 1}">Delete</button>
          </div>
        </li>`)}
    </ol>`
  : html`
    <div class="empty">
      <h2>No questions yet</h2>
      <p>Add the first one with the form.</p>
    </div>`;

const questionForm = (question, editing) => html`
  <form class="sheet sheet--padded">
    <h2>${editing === null ? 'Add a question' : `Edit question ${editing + 1}`}</h2>
    <label class="field">
      <span class="field__label">Question</span>
      <textarea class="input" name="text" rows="4" required>${question.text}</textarea>
    </label>
    <fieldset class="field">
      <legend class="field__label">Options</legend>
      <p class="field__hint">Fill in the bubble of the right answer.</p>
      ${OPTION_LETTERS.map((letter, i) => html`
        <div class="option-input">
          <label class="option-input__mark" title="Mark ${letter} as the right answer">
            <input class="visually-hidden" type="radio" name="correct" value="${i}" required aria-label="${letter} is the right answer" ${question.correct === i && 'checked'}>
            <span class="bubble">${letter}</span>
          </label>
          <input class="input" name="option${i}" required value="${question.options[i]}" aria-label="Option ${letter}">
        </div>`)}
    </fieldset>
    ${field('Marks', { name: 'marks', type: 'number', value: question.marks, min: 0, step: 0.5, required: true })}
    ${problemBox}
    <div class="actions">
      <button class="button" type="submit">${editing === null ? 'Add question' : 'Save question'}</button>
      ${editing !== null && html`<button class="button button--outline" type="button" data-cancel>Cancel</button>`}
    </div>
  </form>`;
