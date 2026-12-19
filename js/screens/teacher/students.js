// Every student account: search, edit, ban from a quiz, delete.

import { $, on } from '../../core/dom.js';
import { html } from '../../core/html.js';
import { listQuizzes } from '../../data/quizzes.js';
import { listStudents, updateStudent } from '../../data/students.js';
import { listBanned, unbanStudent } from '../../data/participants.js';
import { statusOf } from '../../logic/quiz-status.js';
import { plural } from '../../logic/format.js';
import { openDialog } from '../../components/dialog.js';
import { field, runFrom } from '../../components/forms.js';
import { icon } from '../../components/icons.js';
import { askToBan, askToDelete } from '../../components/student-actions.js';
import { toast } from '../../components/toast.js';

export async function studentsScreen() {
  let [students, quizzes] = await Promise.all([listStudents(), listQuizzes()]);
  let quiz = quizzes.find(item => statusOf(item) === 'live') || quizzes[0];     // the quiz for bans
  let banned = quiz ? await listBanned(quiz.id) : new Set();

  return {
    title: 'Students',
    html: html`
      <header class="page-head"><h1>Students</h1></header>
      <div class="toolbar">
        <label class="search">
          <span class="visually-hidden">Search students</span>
          ${icon('search')}<input class="input" type="search" placeholder="Search name, roll or email" data-search>
        </label>
        ${quiz && html`
          <label class="toolbar__pick">
            <span>Bans apply to</span>
            <select class="input" data-quiz>${quizzes.map(item => html`<option value="${item.id}" ${item === quiz && 'selected'}>${item.title} (${item.code})</option>`)}</select>
          </label>`}
      </div>
      <p class="table-count" role="status"></p>
      <div class="sheet table-scroll">
        <table class="table table--stack">
          <thead><tr><th>Roll</th><th>Student</th><th>Account</th><th><span class="visually-hidden">Actions</span></th></tr></thead>
          <tbody></tbody>
        </table>
      </div>`,

    mount(root) {
      let search = '';
      const matches = student => [student.name, student.roll, student.email, student.guest && 'guest'].join(' ').toLowerCase().includes(search);

      const draw = () => {
        const shown = students.filter(matches);
        $('.table-count', root).textContent = search
          ? `${shown.length} of ${plural(students.length, 'student')}`
          : plural(students.length, 'student');
        $('tbody', root).innerHTML = shown.length
          ? html`${shown.map(student => studentRow(student, quiz, banned.has(student.id)))}`
          : html`<tr><td colspan="4" class="table__empty">${students.length ? 'No student matches that search.' : 'No students yet. They appear here when they register or join as a guest.'}</td></tr>`;
      };
      const find = button => students.find(student => student.id === button.dataset.student);

      $('[data-search]', root).oninput = event => { search = event.target.value.trim().toLowerCase(); draw(); };

      on(root, 'change', '[data-quiz]', (event, select) => runFrom(select, async () => {
        const chosen = quizzes.find(item => item.id === select.value);
        try {
          banned = await listBanned(chosen.id);
          quiz = chosen;
        } finally {
          select.value = quiz.id;          // still the old quiz if loading failed
        }
        draw();
      }));

      on(root, 'click', '[data-edit]', async (event, button) => {
        const student = find(button);
        const changed = await askToEdit(student);
        if (changed) { Object.assign(student, changed); draw(); toast(`${student.name} saved`); }
      });

      on(root, 'click', '[data-ban]', async (event, button) => {
        const student = find(button);
        if (await askToBan(student, quiz)) { banned.add(student.id); draw(); toast(`${student.name} is banned from ${quiz.title}`); }
      });

      on(root, 'click', '[data-unban]', (event, button) => runFrom(button, async () => {
        const student = find(button);
        await unbanStudent(quiz.id, student.id);
        banned.delete(student.id);
        draw();
        toast(`${student.name} can take ${quiz.title} again`);
      }));

      on(root, 'click', '[data-delete]', async (event, button) => {
        const student = find(button);
        if (await askToDelete(student)) { students = students.filter(other => other !== student); draw(); toast(`${student.name} was deleted`); }
      });

      draw();
    },
  };
}

// Returns the new name and roll, or null when the teacher cancelled.
async function askToEdit(student) {
  let changed = null;
  await openDialog({
    title: 'Edit student',
    body: html`
      <p>${student.guest ? 'Guest account' : student.email}</p>
      ${field('Full name', { name: 'name', value: student.name, required: true, maxlength: 60 })}
      ${field('Roll', { name: 'roll', value: student.roll, required: true, maxlength: 20 })}`,
    submit: 'Save student',
    async work({ name, roll }) {
      await updateStudent(student.id, { name, roll });
      changed = { name, roll };
    },
  });
  return changed;
}

const studentRow = (student, quiz, isBanned) => html`
  <tr>
    <td class="table__roll">${student.roll}</td>
    <td class="table__main"><b>${student.name}</b>${isBanned && html` <span class="tag tag--banned">Banned</span>`}</td>
    <td class="table__info">${student.guest ? 'Guest' : student.email}</td>
    <td class="table__actions">
      <button class="button button--quiet button--small" type="button" data-edit data-student="${student.id}" aria-label="Edit ${student.name}">Edit</button>
      ${quiz && (isBanned
        ? html`<button class="button button--quiet button--small" type="button" data-unban data-student="${student.id}" aria-label="Unban ${student.name}">Unban</button>`
        : html`<button class="button button--quiet button--small" type="button" data-ban data-student="${student.id}" aria-label="Ban ${student.name}">Ban</button>`)}
      <button class="button button--quiet button--small button--red" type="button" data-delete data-student="${student.id}" aria-label="Delete ${student.name}">Delete</button>
    </td>
  </tr>`;
