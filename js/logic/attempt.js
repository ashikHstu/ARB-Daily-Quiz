// One student's run through a quiz: which question they are on, how long is left, what they chose.
// It is kept in this browser until it is handed in, so a reload or a closed tab loses nothing.
// The clock doesn't stop while the page is closed.

import { questionOrder } from './question-order.js';

// Falls back to memory when the browser blocks storage (some private windows do).
const memory = {};
const storage = {
  read(key) {
    try { return JSON.parse(localStorage.getItem(key)) || memory[key]; } catch { return memory[key]; }
  },
  write(key, value) {
    memory[key] = value;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* memory has it */ }
  },
  remove(key) {
    delete memory[key];
    try { localStorage.removeItem(key); } catch { /* nothing was stored */ }
  },
};

const keyFor = (quizId, uid) => `st_${quizId}_${uid}`;

export const hasAttempt = (quizId, uid) => Boolean(storage.read(keyFor(quizId, uid)));

export class Attempt {
  // Continues the saved attempt if there is one, otherwise starts the clock now.
  constructor(quiz, uid, questionCount) {
    this.quiz = quiz;
    this.key = keyFor(quiz.id, uid);
    this.count = questionCount;
    this.order = questionOrder(questionCount, uid + quiz.id);
    this.limit = quiz.secondsPerQuestion * 1000;
    this.state = storage.read(this.key) || {
      idx: 0,                          // position in this student's order
      t0: Date.now(),                  // when they started
      qEnd: Date.now() + this.limit,   // when the current question closes
      ans: {},                         // question -> chosen option
      times: {},                       // question -> milliseconds needed
    };
    this.state.times = this.state.times || {};     // attempts saved by an early version don't have it
    this.skipClosedQuestions();
  }

  // Moves past every question whose time is over. That can be several at once when the page was
  // closed or the phone was locked, because the clock keeps running.
  skipClosedQuestions() {
    while (!this.isOver && Date.now() >= this.state.qEnd) {
      this.state.idx++;
      this.state.qEnd += this.limit;
    }
    this.save();
  }

  save() { storage.write(this.key, this.state); }
  forget() { storage.remove(this.key); }

  get position() { return this.state.idx; }
  get question() { return this.order[this.state.idx]; }
  get isLast() { return this.state.idx === this.count - 1; }
  get isOver() { return this.state.idx >= this.count; }
  get timeLeft() { return Math.max(0, this.state.qEnd - Date.now()); }
  get answeredCount() { return Object.keys(this.state.ans).length; }

  answerTo(question) { return this.state.ans[question]; }

  choose(option) {
    this.state.ans[this.question] = option;
    this.state.times[this.question] = this.limit - this.timeLeft;
    this.save();
  }

  clear() {
    delete this.state.ans[this.question];
    delete this.state.times[this.question];
    this.save();
  }

  // The student goes on early: the next question gets its full time from now.
  next() {
    this.state.idx++;
    this.state.qEnd = Date.now() + this.limit;
    this.save();
  }

  // What gets stored in the database, in the teacher's question order.
  result() {
    const all = Array.from({ length: this.count }, (_, i) => i);
    return {
      answers: all.map(i => this.state.ans[i] ?? -1),
      times: all.map(i => this.state.times[i] ?? 0),
      timeTaken: Math.min(Date.now(), this.quiz.end) - this.state.t0,
    };
  }
}
