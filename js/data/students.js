// Student accounts, as the teacher sees them: list, edit, delete.

import { query, where, getDoc, getDocs, setDoc, updateDoc, deleteDoc, serverTimestamp } from '../core/firebase.js';
import { users, userRef, joinedQuizzes, deletedStudentRef, quizzes, submissionRef, banRef } from './paths.js';
import { inGroups, deleteAll } from './groups.js';

const allQuizIds = async () => (await getDocs(quizzes)).docs.map(quiz => quiz.id);

const byRoll = (a, b) => String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true });

export async function listStudents() {
  const found = await getDocs(query(users, where('role', '==', 'student')));
  return found.docs.map(entry => ({ id: entry.id, name: '', roll: '', email: '', ...entry.data() })).sort(byRoll);
}

export async function updateStudent(uid, { name, roll }) {
  await updateDoc(userRef(uid), { name, roll });
  // Every submission keeps its own copy of the name and roll for the standings.
  await inGroups(await allQuizIds(), async quizId => {
    const submission = submissionRef(quizId, uid);
    if ((await getDoc(submission)).exists()) await updateDoc(submission, { name, roll });
  });
}

export async function deleteStudent(uid) {
  // Lock the account first, so it can't send anything while the rest is being deleted.
  await setDoc(deletedStudentRef(uid), { at: serverTimestamp() });

  await inGroups(await allQuizIds(), quizId => Promise.all([
    deleteDoc(submissionRef(quizId, uid)),
    deleteDoc(banRef(quizId, uid)),
  ]));
  await deleteAll(joinedQuizzes(uid));

  // The profile goes last. If anything above fails, the student is still listed and can be deleted again.
  await deleteDoc(userRef(uid));
}
