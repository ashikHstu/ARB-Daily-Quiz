// What students hand in.
//
// answers[i] is the chosen option of question i, or -1 if it was left blank.
// times[i] is how many milliseconds the student needed for it.

import { getDoc, getDocs, setDoc, getCountFromServer, serverTimestamp } from '../core/firebase.js';
import { submissions, submissionRef } from './paths.js';

export const hasSubmitted = async (quizId, uid) => (await getDoc(submissionRef(quizId, uid))).exists();

export const submitAnswers = (quizId, submission) =>
  setDoc(submissionRef(quizId, submission.uid), { ...submission, submittedAt: serverTimestamp() });

export const listSubmissions = async quizId => (await getDocs(submissions(quizId))).docs.map(entry => entry.data());

export const countSubmissions = async quizId => (await getCountFromServer(submissions(quizId))).data().count;
