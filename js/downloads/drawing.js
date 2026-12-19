// Draws the standings on a canvas, in the colours and the typeface of the app (css/tokens.css).

import { APP_NAME } from '../settings.js';
import { totalMarks } from '../logic/scoring.js';
import { statusOf } from '../logic/quiz-status.js';
import { clock, fullDay, period, plural, stopwatch } from '../logic/format.js';

/* ---------- sizes in CSS pixels ---------- */

export const MARGIN = 40;
export const TITLE = 82, HEAD = 46, ROW = 38, FOOT = 32, NOTE = 30;
const RANK = 48, SCORE = 76;
export const FULL_CELL = 46;        // room for the mark and the time under it
export const SMALL_CELL = 17;       // room for the mark only

/* ---------- pen: the few shapes we need ---------- */

const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const font = (weight, size) => `${weight} ${size}px ${token('--font')}`;

// A canvas doesn't wait for fonts by itself.
export const loadFonts = () => Promise.all([400, 650, 700].map(weight => document.fonts.load(font(weight, 14))));

export function newCanvas(width, height, scale) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / width, canvas.height / height);
  ctx.fillStyle = token('--sheet');
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = 'alphabetic';
  return { canvas, ctx };
}

// Text that would be wider than maxWidth is squeezed to fit.
function write(ctx, text, x, y, { weight = 400, size = 14, color = '--ink', align = 'left', maxWidth } = {}) {
  ctx.font = font(weight, size);
  ctx.fillStyle = token(color);
  ctx.textAlign = align;
  ctx.fillText(text, x, y, maxWidth);
}

function rule(ctx, x1, y1, x2, y2, color = '--print-line', width = 1) {
  ctx.strokeStyle = token(color);
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function shape(ctx, points, color) {
  ctx.strokeStyle = token(color);
  ctx.lineWidth = 2;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const line of points) line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}
const tick = (ctx, x, y) => shape(ctx, [[[x - 4.5, y], [x - 1.5, y + 3.2], [x + 4.7, y - 3.4]]], '--right');
const cross = (ctx, x, y) => shape(ctx, [[[x - 3.6, y - 3.6], [x + 3.6, y + 3.6]], [[x + 3.6, y - 3.6], [x - 3.6, y + 3.6]]], '--wrong');

// Four bubbles with one filled in, like the logo on the page.
function logo(ctx, x, y) {
  [[0, 0], [10, 0], [0, 10], [10, 10]].forEach(([dx, dy], i) => {
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, 3.7, 0, 2 * Math.PI);
    ctx.strokeStyle = token(i === 1 ? '--ink' : '--print-mid');
    ctx.lineWidth = 1.6;
    ctx.stroke();
    if (i === 1) { ctx.fillStyle = token('--ink'); ctx.fill(); }
  });
}

/* ---------- columns ---------- */

// The column with names is as wide as the longest name, within limits.
function nameWidth(rows) {
  const { ctx } = newCanvas(1, 1, 1);
  const widths = rows.map(row => { ctx.font = font(650, 14); return ctx.measureText(row.name || row.roll).width; });
  return Math.min(280, Math.max(130, ...widths) + 28);
}

// How many question columns of this size fit next to the names.
export const columnsThatFit = (width, rows, cell) => Math.floor((width - 2 * MARGIN - RANK - nameWidth(rows) - SCORE) / cell);

// The width a picture needs to show this many questions side by side.
export const widthFor = (count, rows, cell) => 2 * MARGIN + RANK + nameWidth(rows) + SCORE + count * cell;

/* ---------- the sheet ---------- */

// Draws the rows from..to and the questions first..last of the standings on one canvas.
export function drawSheet(ctx, { quiz, questions, rows }, { width, height, from, to, first, last, pageLabel }) {
  const right = width - MARGIN;
  const count = last - first;
  const cell = count ? Math.min(76, (width - 2 * MARGIN - RANK - nameWidth(rows) - SCORE) / count) : 0;
  const small = cell < FULL_CELL - 0.5;
  const cellsLeft = right - count * cell;                // the name column takes the space that is left
  const scoreRight = cellsLeft - 14;
  const nameLeft = MARGIN + RANK;
  const nameSpace = cellsLeft - SCORE - nameLeft - 8;
  const middleOf = i => cellsLeft + (i - first + 0.5) * cell;

  /* title */
  let y = MARGIN;
  write(ctx, quiz.title, MARGIN, y + 20, { weight: 700, size: 24, maxWidth: width - 2 * MARGIN - 150 });
  const when = statusOf(quiz) === 'ended' ? period(quiz.start, quiz.end, fullDay) : `Not final, as of ${fullDay(Date.now())}, ${clock(Date.now())}`;
  write(ctx, `${when}. ${plural(rows.length, 'student')}, ${plural(questions.length, 'question')}, ${plural(totalMarks(questions), 'mark')}.`, MARGIN, y + 46, { color: '--ink-soft', maxWidth: width - 2 * MARGIN });
  write(ctx, APP_NAME, right, y + 17, { weight: 700, size: 14, align: 'right' });
  ctx.font = font(700, 14);
  logo(ctx, right - ctx.measureText(APP_NAME).width - 22, y + 7);
  y += TITLE;

  /* column heads */
  rule(ctx, MARGIN, y, right, y, '--ink', 1.5);
  const headLine = y + 19;
  const head = { weight: 650, size: 13, color: '--print' };
  write(ctx, 'Rank', MARGIN + RANK / 2, headLine + 8, { ...head, align: 'center' });
  write(ctx, 'Student', nameLeft + 8, headLine + 8, head);
  write(ctx, 'Score', scoreRight, headLine, { ...head, align: 'right' });
  write(ctx, `of ${totalMarks(questions)}`, scoreRight, headLine + 16, { size: 11.5, color: '--ink-soft', align: 'right' });
  for (let i = first; i < last; i++) {
    write(ctx, small ? String(i + 1) : `Q${i + 1}`, middleOf(i), small ? headLine + 8 : headLine, { ...head, size: small ? 11 : 13, align: 'center', maxWidth: cell - 2 });
    if (!small) write(ctx, plural(questions[i].marks, 'mark'), middleOf(i), headLine + 16, { size: 11.5, color: '--ink-soft', align: 'center', maxWidth: cell - 4 });
  }
  y += HEAD;

  /* students */
  for (const row of rows.slice(from, to)) {
    row.results.slice(first, last).forEach(({ mark, took }, i) => {
      const left = cellsLeft + i * cell, middle = left + cell / 2;
      if (mark === 'blank') return write(ctx, '–', middle, y + ROW / 2 + 5, { color: '--ink-soft', align: 'center' });
      ctx.fillStyle = token(mark === 'right' ? '--right-wash' : '--wrong-wash');
      ctx.fillRect(left + 0.5, y, cell - 1, ROW);
      const note = mark === 'right' ? took > 0 && stopwatch(took) : quiz.negative && `−${quiz.penalty}`;
      (mark === 'right' ? tick : cross)(ctx, middle, y + (small || !note ? ROW / 2 : 13));
      if (!small && note) write(ctx, note, middle, y + 31, { size: 11.5, color: mark === 'right' ? '--right' : '--wrong', align: 'center' });
    });
    rule(ctx, MARGIN, y, right, y);
    write(ctx, String(row.rank), MARGIN + RANK / 2, y + ROW / 2 + 5, { weight: 700, align: 'center' });
    write(ctx, row.name || row.roll, nameLeft + 8, y + 17, { weight: 650, maxWidth: nameSpace });
    if (row.name) write(ctx, String(row.roll), nameLeft + 8, y + 31, { size: 11.5, color: '--ink-soft', maxWidth: nameSpace });
    write(ctx, String(row.score), scoreRight, y + 17, { weight: 700, size: 15, align: 'right' });
    write(ctx, stopwatch(row.time), scoreRight, y + 31, { size: 11.5, color: '--ink-soft', align: 'right' });
    y += ROW;
  }

  /* how many got each question right */
  if (to === rows.length) {
    rule(ctx, MARGIN, y, right, y);
    write(ctx, small ? 'Right answers' : `Right answers, of ${rows.length}`, nameLeft + 8, y + 20, { size: 12, color: '--ink-soft', maxWidth: nameSpace + SCORE });
    for (let i = first; i < last; i++) {
      const correct = rows.filter(row => row.results[i].mark === 'right').length;
      write(ctx, String(correct), middleOf(i), y + 20, { size: small ? 10.5 : 12, color: '--ink-soft', align: 'center', maxWidth: cell - 2 });
    }
    y += FOOT;
  }
  rule(ctx, MARGIN, y, right, y, '--ink', 1.5);

  /* notes at the bottom */
  const bottom = height - MARGIN + 6;
  write(ctx, 'Highest score first. Equal scores are ranked by the time spent on right answers.', MARGIN, bottom, { size: 11.5, color: '--ink-soft' });
  if (pageLabel) write(ctx, pageLabel, right, bottom, { size: 11.5, color: '--ink-soft', align: 'right' });
}
