// Marks and ranking. Higher score first; equal scores are separated by time, like Codeforces:
// the time is the total a student needed for the questions they got right.

// One result per question: 'right', 'wrong' or 'blank'.
function markAnswer(answer, question) {
  if (answer === undefined || answer === null || answer < 0) return 'blank';
  return answer === question.correct ? 'right' : 'wrong';
}

function scoreSubmission(submission, questions, quiz) {
  let score = 0, time = 0;
  const results = questions.map((question, i) => {
    const mark = markAnswer(submission.answers[i], question);
    const took = submission.times?.[i] || 0;
    if (mark === 'right') { score += question.marks; time += took; }
    if (mark === 'wrong' && quiz.negative) score -= quiz.penalty;
    return { mark, took };
  });
  return {
    uid: submission.uid,
    name: submission.name,
    roll: submission.roll,
    score: Math.round(score * 100) / 100,
    time: submission.times ? time : submission.timeTaken,    // the oldest submissions have no time per question
    results,
  };
}

// Returns the rows of the standings, best first. Students with the same score and time share a rank.
export function rankSubmissions(submissions, questions, quiz) {
  const rows = submissions
    .map(submission => scoreSubmission(submission, questions, quiz))
    .sort((a, b) => b.score - a.score || a.time - b.time);
  rows.forEach((row, i) => {
    const above = rows[i - 1];
    row.rank = above && above.score === row.score && above.time === row.time ? above.rank : i + 1;
  });
  return rows;
}

export const totalMarks = questions => questions.reduce((sum, question) => sum + question.marks, 0);
