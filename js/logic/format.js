// Turns times and durations into text. Dates follow the language settings of the browser.

const SECOND = 1000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE, DAY = 24 * HOUR;

const pad = number => String(number).padStart(2, '0');
const startOfDay = ms => new Date(ms).setHours(0, 0, 0, 0);

/* ---------- dates ---------- */

// Today, Tomorrow, Sat 19 Dec, or Sat 19 Dec 2026 when it's another year.
export function day(ms) {
  const now = Date.now();
  const distance = Math.round((startOfDay(ms) - startOfDay(now)) / DAY);
  if (distance === 0) return 'Today';
  if (distance === 1) return 'Tomorrow';
  if (distance === -1) return 'Yesterday';
  if (new Date(ms).getFullYear() !== new Date(now).getFullYear()) return fullDay(ms);
  return new Date(ms).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}

// For anything that is read later, such as a downloaded file, where Today would be wrong.
export const fullDay = ms => new Date(ms).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export const clock = ms => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export const dateTime = ms => `${day(ms)}, ${clock(ms)}`;

// Today, 14:40 to 15:30. With `nameOfDay: fullDay` the date is written out: Thu 17 Dec 2026, 14:40 to 15:30
export function period(start, end, nameOfDay = day) {
  const opens = `${nameOfDay(start)}, ${clock(start)}`;
  return startOfDay(start) === startOfDay(end) ? `${opens} to ${clock(end)}` : `${opens} to ${nameOfDay(end)}, ${clock(end)}`;
}

// The format <input type="datetime-local"> needs: 2026-12-19T14:40
export function inputDateTime(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* ---------- durations ---------- */

// 0:32, 24:13 or 2:09:13
export function countdown(ms) {
  const seconds = Math.max(0, Math.ceil(ms / SECOND));
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

// 3 days, 2 h 9 min, 24 min
export function roughly(ms) {
  if (ms >= 2 * DAY) return `${Math.floor(ms / DAY)} days`;
  if (ms >= HOUR) return `${Math.floor(ms / HOUR)} h ${Math.floor(ms / MINUTE) % 60} min`;
  if (ms >= MINUTE) return `${Math.floor(ms / MINUTE)} min`;
  return 'less than a minute';
}

// minutes(270) is "4 min 30 s"
export function minutes(seconds) {
  const parts = [Math.floor(seconds / 60) && `${Math.floor(seconds / 60)} min`, seconds % 60 && `${seconds % 60} s`];
  return parts.filter(Boolean).join(' ') || '0 min';
}

// 1:26 for the standings
export function stopwatch(ms) {
  const seconds = Math.round(ms / SECOND);
  return `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`;
}

/* ---------- counting ---------- */

// plural(1, 'question') is "1 question", plural(3, 'question') is "3 questions"
export const plural = (count, one, many = one + 's') => `${count} ${count === 1 ? one : many}`;
