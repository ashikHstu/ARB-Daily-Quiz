// For work on many documents at once.

import { getDocs, deleteDoc } from '../core/firebase.js';

// Runs work(item) for every item, 25 at a time, so hundreds of requests don't leave together.
export async function inGroups(items, work) {
  const results = [];
  for (let i = 0; i < items.length; i += 25) results.push(...await Promise.all(items.slice(i, i + 25).map(work)));
  return results;
}

// Firestore can't delete a whole collection in one go, so this deletes its documents.
export async function deleteAll(source) {
  await inGroups((await getDocs(source)).docs, entry => deleteDoc(entry.ref));
}
