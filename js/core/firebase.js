// The only file that loads Firebase. To upgrade it, change the version in these addresses.

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { firebaseConfig } from '../../firebase-config.js';

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

export {
  onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signInAnonymously, signOut, deleteUser,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

// "FromServer" turns a lost connection into an error the app can explain. Without it Firebase
// answers from its empty cache, and the page would claim that there are no quizzes.
export {
  getDocFromServer as getDoc, getDocsFromServer as getDocs, getCountFromServer,
  doc, collection, query, where, orderBy,
  setDoc, updateDoc, deleteDoc, writeBatch,
  Timestamp, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
