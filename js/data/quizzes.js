// Quizzes and their questions.

import {
  auth, db, doc, query, where, orderBy,
  getDoc, getDocs, updateDoc, deleteDoc, writeBatch, Timestamp, serverTimestamp,
} from '../core/firebase.js';
import { Problem } from '../core/errors.js';
import { CODE_CHARACTERS, CODE_LENGTH, DEFAULT_SECONDS_PER_QUESTION } from '../settings.js';
import { quizzes, quizRef, content, contentRef, submissions, bans } from './paths.js';
import { deleteAll } from './groups.js';

/* ---------- the two shapes of a quiz: in the app and in the database ---------- */

export function quizFrom(snapshot) {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    title: data.title,
    code: data.code,
    start: data.startTime.toMillis(),
    end: data.endTime.toMillis(),
    secondsPerQuestion: data.qTime || DEFAULT_SECONDS_PER_QUESTION,
    negative: Boolean(data.negative),
    penalty: data.penalty || 0,
  };
}

const toDatabase = quiz => ({
  title: quiz.title,
  startTime: Timestamp.fromMillis(quiz.start),
  endTime: Timestamp.fromMillis(quiz.end),
  qTime: quiz.secondsPerQuestion,
  negative: quiz.negative,
  penalty: quiz.negative ? quiz.penalty : 0,
});

/* ---------- finding quizzes ---------- */

export async function listQuizzes() {
  const found = await getDocs(query(quizzes, orderBy('createdAt', 'desc')));
  return found.docs.map(quizFrom);
}

export async function getQuiz(quizId) {
  const found = await getDoc(quizRef(quizId));
  if (!found.exists()) throw new Problem('This quiz no longer exists. It may have been deleted.');
  return quizFrom(found);
}

export async function findQuizByCode(code) {
  const found = await getDocs(query(quizzes, where('code', '==', code)));
  if (found.empty) throw new Problem(`No quiz has the code ${code}. Check it with your teacher.`);
  return quizFrom(found.docs[0]);
}

/* ---------- creating, changing and deleting quizzes ---------- */

export async function createQuiz(values, copyFromId) {
  const code = await unusedCode();
  const questions = copyFromId ? await getQuestionsWithAnswers(copyFromId) : [];

  const ref = doc(quizzes);
  const batch = writeBatch(db);                // all of it is saved, or none of it
  batch.set(ref, { ...toDatabase(values), code, createdAt: serverTimestamp(), createdBy: auth.currentUser.uid });
  if (questions.length) putQuestions(batch, ref.id, questions);
  await batch.commit();
  return ref.id;
}

export const updateQuiz = (quizId, values) => updateDoc(quizRef(quizId), toDatabase(values));

// The quiz itself goes last. If something fails before that, it is still listed and can be deleted again.
export async function deleteQuiz(quizId) {
  await deleteAll(submissions(quizId));
  await deleteAll(bans(quizId));
  await deleteAll(content(quizId));
  await deleteDoc(quizRef(quizId));
}

async function unusedCode() {
  const randomCharacter = () => CODE_CHARACTERS[Math.floor(Math.random() * CODE_CHARACTERS.length)];
  for (;;) {
    const code = Array.from({ length: CODE_LENGTH }, randomCharacter).join('');
    if ((await getDocs(query(quizzes, where('code', '==', code)))).empty) return code;
  }
}

/* ---------- questions ----------
   The right answers are stored apart from the questions, because students may read the questions
   as soon as the quiz starts but the answers only after it ends. */

export async function getQuestions(quizId) {
  const saved = await getDoc(contentRef(quizId, 'questions'));
  return saved.data()?.list || [];
}

// The same list, with the index of the right option added to each question as `correct`
// (null if none was saved).
export async function getQuestionsWithAnswers(quizId) {
  const [questions, keys] = await Promise.all([getQuestions(quizId), getDoc(contentRef(quizId, 'keys'))]);
  const answers = keys.data()?.answers || [];
  return questions.map((question, i) => ({ ...question, correct: answers[i] ?? null }));
}

export async function saveQuestions(quizId, questions) {
  const batch = writeBatch(db);
  putQuestions(batch, quizId, questions);
  await batch.commit();
}

function putQuestions(batch, quizId, questions) {
  batch.set(contentRef(quizId, 'questions'), { list: questions.map(({ text, options, marks }) => ({ text, options, marks })) });
  batch.set(contentRef(quizId, 'keys'), { answers: questions.map(question => question.correct) });
}
