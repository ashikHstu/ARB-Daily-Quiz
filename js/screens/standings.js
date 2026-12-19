// The standings of a quiz. Teachers can open them at any time, students once the quiz has ended.

import { $, on } from '../core/dom.js';
import { html } from '../core/html.js';
import { Problem } from '../core/errors.js';
import { refresh } from '../core/router.js';
import { session, isTeacher } from '../session.js';
import { getQuiz, getQuestionsWithAnswers } from '../data/quizzes.js';
import { listSubmissions } from '../data/submissions.js';
import { isBanned } from '../data/participants.js';
import { statusOf } from '../logic/quiz-status.js';
import { rankSubmissions, totalMarks } from '../logic/scoring.js';
import { dateTime, period, plural, stopwatch } from '../logic/format.js';
import { runFrom } from '../components/forms.js';
import { icon } from '../components/icons.js';
import { copyCode } from '../components/quiz-code.js';
import { quizHeader } from '../components/quiz-header.js';

export async function standingsScreen({ quizId }) {
  const quiz = await getQuiz(quizId);
  if (!isTeacher()) await checkStudentAccess(quiz);

  const [questions, submissions] = await Promise.all([getQuestionsWithAnswers(quizId), listSubmissions(quizId)]);
  const rows = rankSubmissions(submissions, questions, quiz);

  return {
    title: `Standings of ${quiz.title}`,
    html: html`
      ${isTeacher() ? quizHeader(quiz, 'standings') : studentHeader(quiz)}
      ${rows.length ? html`
        ${!isTeacher() && ownResult(rows, questions)}
        <div class="toolbar">
          <p class="toolbar__text">Highest score first. Equal scores are ranked by the time spent on right answers.</p>
          <div class="toolbar__buttons">
            ${statusOf(quiz) === 'live' && html`<button class="button button--outline button--small" type="button" data-refresh>Update list</button>`}
            <button class="button button--outline button--small" type="button" data-download="pdf">${icon('download')}Download PDF</button>
            <button class="button button--outline button--small" type="button" data-download="image">${icon('download')}Download image</button>
          </div>
        </div>
        ${standingsTable(rows, questions, quiz)}` : html`
        <div class="empty">
          <h2>No results yet</h2>
          <p>${statusOf(quiz) === 'ended' ? 'Nobody submitted this quiz.' : 'Students appear here as soon as they submit.'}</p>
        </div>`}`,

    mount(root) {
      const copyButton = $('[data-copy]', root);
      if (copyButton) copyButton.onclick = () => copyCode(copyButton);
      on(root, 'click', '[data-refresh]', refresh);
      on(root, 'click', '[data-download]', (event, button) => runFrom(button, async () => {
        const { downloadStandings } = await import('../downloads/standings.js');    // loaded only when needed
        await downloadStandings(button.dataset.download, { quiz, questions, rows });
      }));
    },
  };
}

async function checkStudentAccess(quiz) {
  if (await isBanned(quiz.id, session.user.uid)) throw new Problem('Your teacher has banned you from this quiz, so you can’t see its standings.');
  if (statusOf(quiz) !== 'ended') throw new Problem(`The standings open when the quiz closes: ${dateTime(quiz.end)}.`);
}

/* ---------- pieces of the page ---------- */

const studentHeader = quiz => html`
  <header class="quiz-head">
    <a class="back-link" href="#/">${icon('back')}Your quizzes</a>
    <h1>${quiz.title}</h1>
    <p class="quiz-head__when">${period(quiz.start, quiz.end)}</p>
  </header>`;

function ownResult(rows, questions) {
  const own = rows.find(row => row.uid === session.user.uid);
  if (!own) return html`<p class="notice">You didn’t submit this quiz, so you aren’t in the list.</p>`;
  const count = mark => own.results.filter(result => result.mark === mark).length;
  return html`
    <dl class="facts facts--result">
      <div><dt>Your rank</dt><dd>${own.rank} of ${rows.length}</dd></div>
      <div><dt>Your score</dt><dd>${own.score} of ${totalMarks(questions)}</dd></div>
      <div><dt>Right</dt><dd>${count('right')}</dd></div>
      <div><dt>Wrong</dt><dd>${count('wrong')}</dd></div>
      <div><dt>Left blank</dt><dd>${count('blank')}</dd></div>
    </dl>`;
}

const standingsTable = (rows, questions, quiz) => html`
  <div class="sheet table-scroll" tabindex="0" role="region" aria-label="Standings">
    <table class="table standings">
      <thead>
        <tr>
          <th class="standings__rank">Rank</th>
          <th class="standings__student">Student</th>
          <th class="standings__score">Score<small>of ${totalMarks(questions)}</small></th>
          ${questions.map((question, i) => html`<th class="standings__cell">Q${i + 1}<small>${plural(question.marks, 'mark')}</small></th>`)}
        </tr>
      </thead>
      <tbody>
        ${rows.map(row => html`
          <tr class="${row.uid === session.user.uid && 'is-me'}">
            <td class="standings__rank">${row.rank}</td>
            <th class="standings__student" scope="row">${row.name || row.roll}<small>${row.name && row.roll}${row.uid === session.user.uid && ' (you)'}</small></th>
            <td class="standings__score"><b>${row.score}</b><small>${stopwatch(row.time)}</small></td>
            ${row.results.map(result => resultCell(result, quiz))}
          </tr>`)}
      </tbody>
      <tfoot>
        <tr>
          <td class="standings__rank"></td>
          <th class="standings__student" scope="row">Right answers</th>
          <td class="standings__score"></td>
          ${questions.map((_, i) => html`<td class="standings__cell">${rows.filter(row => row.results[i].mark === 'right').length} of ${rows.length}</td>`)}
        </tr>
      </tfoot>
    </table>
  </div>`;

function resultCell({ mark, took }, quiz) {
  if (mark === 'blank') return html`<td class="standings__cell is-blank"><span aria-label="Left blank">–</span></td>`;
  if (mark === 'right') return html`<td class="standings__cell is-right"><span role="img" aria-label="Right">${icon('check')}</span><small>${took > 0 && stopwatch(took)}</small></td>`;
  return html`<td class="standings__cell is-wrong"><span role="img" aria-label="Wrong">${icon('cross')}</span><small>${quiz.negative && `−${quiz.penalty}`}</small></td>`;
}
