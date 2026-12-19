// Who is using the app right now.

import { auth, onAuthStateChanged } from './core/firebase.js';
import { loadProfile, closeDeletedAccount } from './data/accounts.js';

export const session = {
  user: null,        // the Firebase login
  profile: null,     // the person's document in `users`
  notice: '',        // shown once on the login page
};

export const isTeacher = () => session.profile?.role === 'teacher';

async function open(user) {
  const profile = user && await loadProfile(user);
  if (user && !profile) {                      // a teacher deleted this student
    await closeDeletedAccount(user);
    user = null;
    session.notice = 'Your account was deleted by your teacher. If you still take quizzes here, register again.';
  }
  session.user = user;
  session.profile = profile;
}

// Firebase reports every login and logout. While a form is busy signing someone in (and still
// writing their profile) those reports are ignored, so the two don't get in each other's way.
let busy = false;

async function whileBusy(work) {
  busy = true;
  try { return await work(); } finally { busy = false; }
}

// Used by the login, register and guest forms. `signIn` returns the Firebase user.
export const startSession = signIn => whileBusy(async () => open(await signIn()));

// Calls `onChange` when the app starts and whenever someone logs in or out, in any tab.
export function watchSession(onChange, onError) {
  onAuthStateChanged(auth, user => {
    if (!busy) whileBusy(() => open(user)).then(onChange, onError);
  });
}

export function takeNotice() {
  const { notice } = session;
  session.notice = '';
  return notice;
}
