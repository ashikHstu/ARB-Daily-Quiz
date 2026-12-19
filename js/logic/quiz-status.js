// A quiz is upcoming, live or ended, depending only on the time.

export function statusOf(quiz, now = Date.now()) {
  if (now < quiz.start) return 'upcoming';
  if (now < quiz.end) return 'live';
  return 'ended';
}

// For sorting: live quizzes first (the one that closes next on top), then upcoming ones (the next
// one first), then ended ones (the latest first).
const ORDER = ['live', 'upcoming', 'ended'];

export function bySchedule(a, b) {
  const status = statusOf(a), other = statusOf(b);
  if (status !== other) return ORDER.indexOf(status) - ORDER.indexOf(other);
  if (status === 'live') return a.end - b.end;
  if (status === 'upcoming') return a.start - b.start;
  return b.end - a.end;
}
