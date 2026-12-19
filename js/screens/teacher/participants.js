// Who takes part in one quiz: who joined, who is answering, who has submitted, who is banned.

import { $, $$, on } from '../../core/dom.js';
import { html } from '../../core/html.js';
import { refresh } from '../../core/router.js';
import { getQuiz, getQuestions } from '../../data/quizzes.js';
import { listParticipants, unbanStudent } from '../../data/participants.js';
import { statusOf } from '../../logic/quiz-status.js';
import { clock, dateTime } from '../../logic/format.js';
import { runFrom } from '../../components/forms.js';
import { copyCode } from '../../components/quiz-code.js';
import { quizHeader } from '../../components/quiz-header.js';
import { askToBan } from '../../components/student-actions.js';
import { toast } from '../../components/toast.js';

const FILTERS = {
  all: { label: 'All', includes: () => true },
  submitted: { label: 'Submitted', includes: person => person.submitted },
  waiting: { label: 'Not submitted', includes: person => !person.submitted },
};

export async function participantsScreen({ quizId }) {
  const [quiz, participants, questions] = await Promise.all([getQuiz(quizId), listParticipants(quizId), getQuestions(quizId)]);
  const count = filter => participants.filter(FILTERS[filter].includes).length;

  return {
    title: `Participants of ${quiz.title}`,
    html: html`
      ${quizHeader(quiz, 'participants')}
      ${participants.length ? html`
        <div class="toolbar">
          <div class="choices" role="group" aria-label="Show">
            ${Object.entries(FILTERS).map(([name, { label }]) => html`
              <button class="choices__choice" type="button" data-filter="${name}" aria-pressed="${String(name === 'all')}">${label} <b>${count(name)}</b></button>`)}
          </div>
          ${statusOf(quiz) !== 'ended' && html`
            <p class="toolbar__note">As of ${clock(Date.now())} <button class="button button--outline button--small" type="button" data-refresh>Update list</button></p>`}
        </div>
        <div class="sheet table-scroll">
          <table class="table table--stack">
            <thead><tr><th>Roll</th><th>Student</th><th>Status</th><th>Answered</th><th><span class="visually-hidden">Actions</span></th></tr></thead>
            <tbody></tbody>
          </table>
        </div>` : html`
        <div class="empty">
          <h2>Nobody has joined yet</h2>
          <p>Students join with the code <b>${quiz.code}</b>. They appear here as soon as they do.</p>
          ${statusOf(quiz) !== 'ended' && html`<button class="button button--outline" type="button" data-refresh>Update list</button>`}
        </div>`}`,

    mount(root) {
      let filter = 'all';
      const draw = () => {
        if (!participants.length) return;
        const shown = participants.filter(FILTERS[filter].includes);
        $('tbody', root).innerHTML = shown.length
          ? html`${shown.map(person => participantRow(person, quiz, questions.length))}`
          : html`<tr><td colspan="5" class="table__empty">Nobody here at the moment.</td></tr>`;
        for (const button of $$('[data-filter]', root)) button.setAttribute('aria-pressed', button.dataset.filter === filter);
      };
      const find = button => participants.find(person => person.id === button.dataset.person);

      $('[data-copy]', root).onclick = event => copyCode(event.currentTarget);
      on(root, 'click', '[data-filter]', (event, button) => { filter = button.dataset.filter; draw(); });
      on(root, 'click', '[data-refresh]', refresh);
      on(root, 'click', '[data-ban]', async (event, button) => {
        const person = find(button);
        if (await askToBan(person, quiz)) { toast(`${person.name} is banned from this quiz`); refresh(); }
      });
      on(root, 'click', '[data-unban]', (event, button) => runFrom(button, async () => {
        const person = find(button);
        await unbanStudent(quizId, person.id);
        toast(`${person.name} can take this quiz again`);
        return refresh();
      }));
      draw();
    },
  };
}

const participantRow = (person, quiz, questionCount) => html`
  <tr>
    <td class="table__roll">${person.roll}</td>
    <td class="table__main"><b>${person.name}</b><small>${person.guest ? 'Guest' : person.email}</small></td>
    <td class="table__info">${progressOf(person, quiz)}</td>
    <td class="table__side">${person.submitted && `${person.answered} of ${questionCount}`}</td>
    <td class="table__actions">
      ${person.banned
        ? html`<button class="button button--quiet button--small" type="button" data-unban data-person="${person.id}">Unban</button>`
        : html`<button class="button button--quiet button--small" type="button" data-ban data-person="${person.id}">Ban</button>`}
    </td>
  </tr>`;

// "Joined" only says that they entered the code. A student who started before this page existed, or
// whose connection dropped at the wrong moment, also stays on "Joined" until they submit.
function progressOf(person, quiz) {
  const at = ms => ms && html`<small>${dateTime(ms)}</small>`;
  if (person.banned) return html`<span class="tag tag--banned">Banned</span>`;
  if (person.submitted) return html`<span class="tag tag--done">Submitted</span>${at(person.submittedAt)}`;
  if (statusOf(quiz) === 'ended') return html`<span class="tag tag--ended">Did not submit</span>${at(person.startedAt || person.joinedAt)}`;
  if (person.startedAt) return html`<span class="tag tag--live">Answering</span>${at(person.startedAt)}`;
  return html`<span class="tag tag--upcoming">Joined</span>${at(person.joinedAt)}`;
}
