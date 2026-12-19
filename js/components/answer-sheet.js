// The picture on the login page: an answer sheet whose filled-in bubbles spell the name of the app.
// Change the words with SHEET_WORDS in settings.js.

import { html } from '../core/html.js';

// Each letter is 6 bubbles wide and 9 high. Every number is one row, written in binary:
// 51 is 110011, which fills the first two and the last two bubbles.
const LETTERS = {
  A: [30, 63, 51, 51, 63, 63, 51, 51, 51],
  B: [62, 63, 51, 62, 63, 51, 51, 63, 62],
  C: [30, 63, 51, 48, 48, 48, 51, 63, 30],
  D: [62, 63, 51, 51, 51, 51, 51, 63, 62],
  E: [63, 63, 48, 62, 62, 48, 48, 63, 63],
  F: [63, 63, 48, 62, 62, 48, 48, 48, 48],
  G: [30, 63, 51, 48, 55, 55, 51, 63, 30],
  H: [51, 51, 51, 63, 63, 51, 51, 51, 51],
  I: [63, 63, 12, 12, 12, 12, 12, 63, 63],
  J: [15, 15, 3, 3, 3, 3, 51, 63, 30],
  K: [51, 51, 54, 60, 56, 60, 54, 51, 51],
  L: [48, 48, 48, 48, 48, 48, 48, 63, 63],
  M: [51, 63, 63, 63, 51, 51, 51, 51, 51],
  N: [51, 59, 59, 63, 63, 55, 55, 51, 51],
  O: [30, 63, 51, 51, 51, 51, 51, 63, 30],
  P: [62, 63, 51, 51, 63, 62, 48, 48, 48],
  Q: [30, 63, 51, 51, 51, 51, 55, 63, 29],
  R: [62, 63, 51, 51, 63, 62, 54, 51, 51],
  S: [31, 63, 48, 62, 31, 3, 3, 63, 62],
  T: [63, 63, 12, 12, 12, 12, 12, 12, 12],
  U: [51, 51, 51, 51, 51, 51, 51, 63, 30],
  V: [51, 51, 51, 51, 51, 51, 30, 30, 12],
  W: [51, 51, 51, 51, 51, 63, 63, 63, 51],
  X: [51, 51, 30, 30, 12, 30, 30, 51, 51],
  Y: [51, 51, 51, 30, 30, 12, 12, 12, 12],
  Z: [63, 63, 3, 6, 12, 24, 48, 63, 63],
};
const WIDTH = 6, HEIGHT = 9, GAP = 2;
const SIZE = 24;                       // distance between two bubbles
const centre = cell => (cell + 0.5) * SIZE;

// Positions [column, row] of the filled bubbles of one line of text, and how wide it is.
function writeLine(text, top) {
  const marks = [];
  let left = 0;
  for (const letter of text.toUpperCase()) {
    (LETTERS[letter] || []).forEach((bits, row) => {
      for (let column = 0; column < WIDTH; column++) {
        if (bits & (32 >> column)) marks.push([left + column, top + row]);
      }
    });
    left += (letter === ' ' ? 1 : WIDTH) + GAP;
  }
  return { marks, width: left - GAP };
}

export function answerSheet(lines, className) {
  const written = lines.map((text, i) => writeLine(text, i * (HEIGHT + GAP)));
  const columns = Math.max(...written.map(line => line.width));
  const rows = lines.length * (HEIGHT + GAP) - GAP;
  const marks = written.flatMap(line => line.marks);

  // The empty bubbles reach far beyond the words, so they fill any screen.
  return html`
    <svg class="answer-sheet ${className}" viewBox="${-SIZE} ${-SIZE} ${(columns + 2) * SIZE} ${(rows + 2) * SIZE}" aria-hidden="true">
      <defs>
        <pattern id="${className}" width="${SIZE * 4}" height="${SIZE}" patternUnits="userSpaceOnUse">
          ${['A', 'B', 'C', 'D'].map((letter, i) => html`
            <circle cx="${centre(i)}" cy="${centre(0)}" r="9"/>
            <text x="${centre(i)}" y="${centre(0) + 3.6}">${letter}</text>`)}
        </pattern>
      </defs>
      <rect x="${-100 * SIZE}" y="${-100 * SIZE}" width="${300 * SIZE}" height="${300 * SIZE}" fill="url(#${className})"/>
      ${marks.map(([column, row], i) => html`<circle class="answer-sheet__mark" style="--i: ${i}" cx="${centre(column)}" cy="${centre(row)}" r="9.8"/>`)}
    </svg>`;
}
