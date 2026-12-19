// Every student sees the questions in their own order. The order is worked out from the student's
// id and the quiz id, so it is the same again after a reload and nothing has to be stored.

// A small random-number generator that always gives the same numbers for the same seed.
function randomFrom(seed) {
  let state = 2166136261;
  for (const character of seed) state = Math.imul(state ^ character.charCodeAt(0), 16777619);
  return () => {
    state += 0x6D2B79F5;
    let t = Math.imul(state ^ state >>> 15, 1 | state);
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// questionOrder(4, 'abc') might give [2, 0, 3, 1]: show question 2 first, then 0, and so on.
export function questionOrder(count, seed) {
  const random = randomFrom(seed);
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
