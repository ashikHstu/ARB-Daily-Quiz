// Saves the standings as a picture (PNG) or as a PDF that is ready to print on A4.

import { makePdf } from './pdf.js';
import { FOOT, FULL_CELL, HEAD, MARGIN, NOTE, ROW, SMALL_CELL, TITLE, columnsThatFit, drawSheet, loadFonts, newCanvas, widthFor } from './drawing.js';

// `standings` is { quiz, questions, rows }, the same data the page shows.
export async function downloadStandings(format, standings) {
  await loadFonts();
  const name = `${standings.quiz.title} standings`;
  if (format === 'pdf') save(await standingsPdf(standings, name), `${name}.pdf`);
  else save(await standingsPicture(standings), `${name}.png`);
}

/* ---------- one picture with everything ---------- */

const LARGEST_CANVAS = 16e6;        // iPhones can't draw on a canvas with more pixels than this

async function standingsPicture(standings) {
  const { questions, rows } = standings;
  const cell = questions.length <= 40 ? 60 : 24;
  const width = Math.max(760, widthFor(questions.length, rows, cell));
  const height = 2 * MARGIN + TITLE + HEAD + rows.length * ROW + FOOT + NOTE;
  const scale = Math.min(2, Math.sqrt(LARGEST_CANVAS / (width * height)));

  const { canvas, ctx } = newCanvas(width, height, scale);
  drawSheet(ctx, standings, { width, height, from: 0, to: rows.length, first: 0, last: questions.length });
  return toBlob(canvas, 'image/png');
}

/* ---------- A4 pages ---------- */

const SHORT = 794, LONG = 1123;     // A4 in CSS pixels
const PDF_SCALE = 2.5;              // 240 dots per inch

async function standingsPdf(standings, title) {
  const pages = [];
  const plan = planPages(standings);
  for (const [i, page] of plan.entries()) {
    const { canvas, ctx } = newCanvas(page.width, page.height, PDF_SCALE);
    drawSheet(ctx, standings, { ...page, pageLabel: `Page ${i + 1} of ${plan.length}` });
    const jpeg = await toBlob(canvas, 'image/jpeg', 0.92);
    pages.push({
      jpeg: new Uint8Array(await jpeg.arrayBuffer()),
      pixelWidth: canvas.width, pixelHeight: canvas.height,
      width: page.width, height: page.height,
    });
  }
  return makePdf(pages, title);
}

// The first layout that has room for all questions is used. Upright pages hold more students, and
// the larger boxes also show the time per question.
const LAYOUTS = [
  { width: SHORT, height: LONG, cell: FULL_CELL },
  { width: LONG, height: SHORT, cell: FULL_CELL },
  { width: SHORT, height: LONG, cell: SMALL_CELL },
  { width: LONG, height: SHORT, cell: SMALL_CELL },
];

// With very many questions the table continues on extra pages, and each repeats the names and scores.
function planPages({ questions, rows }) {
  const fits = ({ width, cell }) => columnsThatFit(width, rows, cell);
  const layout = LAYOUTS.find(option => questions.length <= fits(option)) || LAYOUTS[3];
  const { width, height } = layout;
  const parts = Math.max(1, Math.ceil(questions.length / fits(layout)));
  const questionsPerPage = Math.ceil(questions.length / parts);
  const rowsPerPage = Math.floor((height - 2 * MARGIN - TITLE - HEAD - FOOT - NOTE) / ROW);

  const pages = [];
  for (let from = 0; from < rows.length; from += rowsPerPage) {
    for (let part = 0; part < parts; part++) {
      pages.push({
        width, height,
        from, to: Math.min(rows.length, from + rowsPerPage),
        first: part * questionsPerPage, last: Math.min(questions.length, (part + 1) * questionsPerPage),
      });
    }
  }
  return pages;
}

/* ---------- files ---------- */

const toBlob = (canvas, type, quality) => new Promise((resolve, reject) => {
  canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('This browser could not make the file. Try another browser.'))), type, quality);
});

function save(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name.replace(/[\\/:*?"<>|\s]+/g, ' ').trim();      // these characters aren't allowed in file names
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
