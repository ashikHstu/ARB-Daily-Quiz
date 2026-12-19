// Questions the teacher is asked before something happens to a student. Each returns true when it was done.

import { html } from '../core/html.js';
import { deleteStudent } from '../data/students.js';
import { banStudent } from '../data/participants.js';
import { openDialog } from './dialog.js';

const nameOf = student => student.name || student.email || 'this student';

export const askToDelete = student => openDialog({
  title: `Delete ${nameOf(student)}?`,
  body: html`
    <p>This removes the account${student.roll && ` with roll ${student.roll}`}, every quiz result and every ban. It can’t be undone.</p>
    <p>The student can register again later if you want them back.</p>`,
  submit: 'Delete student',
  danger: true,
  work: () => deleteStudent(student.id),
});

export const askToBan = (student, quiz) => openDialog({
  title: `Ban ${nameOf(student)} from this quiz?`,
  body: html`
    <p>They won’t be able to take or see <b>${quiz.title}</b>. If they have handed it in already, their answers are deleted.</p>
    <p>Their account and their other quizzes stay as they are.</p>`,
  submit: 'Ban from this quiz',
  danger: true,
  work: () => banStudent(quiz.id, student.id),
});
