// Who takes part in a quiz: joining, starting, bans, and the teacher's list of participants.

import { getDoc, getDocs, setDoc, deleteDoc, serverTimestamp } from '../core/firebase.js';
import { joinedQuizzes, joinedRef, quizRef, submissionRef, bans, banRef } from './paths.js';
import { inGroups } from './groups.js';
import { quizFrom } from './quizzes.js';
import { listStudents } from './students.js';
import { listSubmissions } from './submissions.js';

/* ---------- what a student does ---------- */

export const joinQuiz = (uid, quiz) =>
  setDoc(joinedRef(uid, quiz.id), { title: quiz.title, code: quiz.code, at: serverTimestamp() }, { merge: true });

// Lets the teacher see who is answering. The quiz goes on even if this can't be saved.
export const markStarted = (uid, quizId) =>
  setDoc(joinedRef(uid, quizId), { startedAt: serverTimestamp() }, { merge: true }).catch(console.warn);

export async function listJoinedQuizzes(uid) {
  const joined = await getDocs(joinedQuizzes(uid));
  const found = await Promise.all(joined.docs.map(async entry => {
    const quiz = await getDoc(quizRef(entry.id));
    if (quiz.exists()) return quizFrom(quiz);
    deleteDoc(entry.ref).catch(console.warn);      // the quiz was deleted, so tidy up this entry
    return null;
  }));
  return found.filter(Boolean);
}

/* ---------- what the teacher sees ---------- */

const toMillis = timestamp => timestamp?.toMillis() ?? null;

// Everyone who joined or handed in this quiz, in order of roll:
// { id, name, roll, email, guest, banned, joinedAt, startedAt, submittedAt, answered }
export async function listParticipants(quizId) {
  const [students, handedIn, banned] = await Promise.all([listStudents(), listSubmissions(quizId), listBanned(quizId)]);
  const submissionOf = new Map(handedIn.map(submission => [submission.uid, submission]));

  const participants = await inGroups(students, async student => {
    const submission = submissionOf.get(student.id);
    submissionOf.delete(student.id);
    const joined = submission ? {} : (await getDoc(joinedRef(student.id, quizId))).data();
    return joined && { ...student, banned: banned.has(student.id), ...progress(joined, submission) };
  });

  // Submissions left over here belong to accounts that no longer have a profile.
  for (const submission of submissionOf.values()) {
    participants.push({ id: submission.uid, name: submission.name, roll: submission.roll, banned: false, ...progress({}, submission) });
  }
  return participants.filter(Boolean);
}

const progress = (joined, submission) => ({
  joinedAt: toMillis(joined.at),
  startedAt: toMillis(joined.startedAt),
  submittedAt: toMillis(submission?.submittedAt),
  submitted: Boolean(submission),
  answered: submission ? submission.answers.filter(answer => answer >= 0).length : null,
});

/* ---------- bans ---------- */

export const isBanned = async (quizId, uid) => (await getDoc(banRef(quizId, uid))).exists();

export const listBanned = async quizId => new Set((await getDocs(bans(quizId))).docs.map(entry => entry.id));

export async function banStudent(quizId, uid) {
  await setDoc(banRef(quizId, uid), { at: serverTimestamp() });
  await deleteDoc(submissionRef(quizId, uid));
}

export const unbanStudent = (quizId, uid) => deleteDoc(banRef(quizId, uid));
