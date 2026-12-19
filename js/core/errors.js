// Turns Firebase error codes into messages that say what to do next.

const WRONG_LOGIN = 'That email and password don’t match. Check both and try again.';

const MESSAGES = {
  'auth/invalid-credential': WRONG_LOGIN,      // which of these three comes depends on the age of the project
  'auth/wrong-password': WRONG_LOGIN,
  'auth/user-not-found': WRONG_LOGIN,
  'auth/invalid-email': 'That email address isn’t complete. It should look like name@example.com.',
  'auth/email-already-in-use': 'That email already has an account. Log in instead.',
  'auth/weak-password': 'Use at least 6 characters for the password.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/admin-restricted-operation': 'Guest access is off. To allow it, turn on Anonymous sign-in in Firebase Authentication.',
  'auth/operation-not-allowed': 'This way of signing in is off. Turn it on in Firebase Authentication.',
  'permission-denied': 'You don’t have permission for this. If you are the teacher, check that the latest firestore.rules are published in Firebase.',
  'unavailable': 'No connection to the database. Check your internet and try again.',
  'resource-exhausted': 'The free daily limit of this Firebase project is used up. It resets once a day.',
};

// Throw this for problems you want to explain in your own words.
export class Problem extends Error {}

export const messageFor = error => MESSAGES[error.code] || error.message;
