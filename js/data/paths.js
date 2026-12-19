// The map of the database: where every kind of document is stored in Firestore.
//
//   users/{uid}                          name, roll, email, role ('student' or 'teacher'), guest
//   users/{uid}/joined/{quizId}          title, code, at, startedAt
//   deletedStudents/{uid}                at
//
//   quizzes/{quizId}                     title, code, startTime, endTime, qTime, negative, penalty, createdAt, createdBy
//   quizzes/{quizId}/content/questions   list: [{ text, options, marks }]
//   quizzes/{quizId}/content/keys        answers: [index of the right option, ...]
//   quizzes/{quizId}/submissions/{uid}   uid, name, roll, answers, times, timeTaken, submittedAt
//   quizzes/{quizId}/banned/{uid}        at
//
// Who may read and write each of them is decided in firestore.rules.

import { db, doc, collection } from '../core/firebase.js';

export const users = collection(db, 'users');
export const userRef = uid => doc(users, uid);
export const joinedQuizzes = uid => collection(db, 'users', uid, 'joined');
export const joinedRef = (uid, quizId) => doc(joinedQuizzes(uid), quizId);
export const deletedStudentRef = uid => doc(db, 'deletedStudents', uid);

export const quizzes = collection(db, 'quizzes');
export const quizRef = quizId => doc(quizzes, quizId);
export const content = quizId => collection(db, 'quizzes', quizId, 'content');
export const contentRef = (quizId, name) => doc(content(quizId), name);
export const submissions = quizId => collection(db, 'quizzes', quizId, 'submissions');
export const submissionRef = (quizId, uid) => doc(submissions(quizId), uid);
export const bans = quizId => collection(db, 'quizzes', quizId, 'banned');
export const banRef = (quizId, uid) => doc(bans(quizId), uid);
