// Logging in, registering, and a student's own profile.

import {
  auth, getDoc, setDoc,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, signInAnonymously, signOut, deleteUser,
} from '../core/firebase.js';
import { userRef, deletedStudentRef } from './paths.js';

export async function logIn({ email, password }) {
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  return user;
}

export async function register({ name, roll, email, password }) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await setDoc(userRef(user.uid), { name, roll, email, role: 'student' });
  return user;
}

export async function enterAsGuest({ name, roll }) {
  const { user } = await signInAnonymously(auth);
  await setDoc(userRef(user.uid), { name, roll, role: 'student', guest: true });
  return user;
}

export const logOut = () => signOut(auth);

// Returns null when a teacher has deleted this student.
export async function loadProfile(user) {
  const saved = await getDoc(userRef(user.uid));
  if (saved.exists()) return saved.data();
  if (await isDeleted(user.uid)) return null;

  const profile = { name: (user.email || '').split('@')[0], email: user.email, role: 'student' };
  await setDoc(userRef(user.uid), profile);
  return profile;
}

export async function completeProfile(user, { name, roll }) {
  const profile = { name, roll, email: user.email, role: 'student' };
  await setDoc(userRef(user.uid), profile);
  return profile;
}

// A web page isn't allowed to delete another person's login. So the teacher's page deletes the
// student's data, and the login itself goes here, the next time that student signs in. After that
// their email is free to register again. Firebase only allows this right after signing in; if the
// student was still signed in from earlier, log them out and it happens next time.
export async function closeDeletedAccount(user) {
  try { await deleteUser(user); } catch { await signOut(auth); }
}

// An error here means the older security rules are still published, and those can't delete anyone.
async function isDeleted(uid) {
  try { return (await getDoc(deletedStudentRef(uid))).exists(); } catch { return false; }
}
