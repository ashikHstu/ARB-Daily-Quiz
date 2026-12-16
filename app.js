import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, addDoc, deleteDoc, collection, query, where, orderBy, getDocs, Timestamp, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const auth = getAuth(initializeApp(firebaseConfig)), db = getFirestore();
const $ = s => document.querySelector(s), root = $('#app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = ms => new Date(ms).toLocaleString([], {dateStyle:'medium', timeStyle:'short'});
const clock = ms => { const s = Math.max(0, Math.ceil(ms/1000)); return [s/3600|0, (s/60|0)%60, s%60].map(n => String(n).padStart(2,'0')).join(':'); };
const toast = t => { const x = $('#toast'); x.textContent = t; x.classList.add('show'); setTimeout(() => x.classList.remove('show'), 3500); };
const errText = e => ({'auth/invalid-credential':'Wrong email or password','auth/email-already-in-use':'Email already registered','auth/weak-password':'Password must be at least 6 characters','permission-denied':'Permission denied (check Firestore rules / quiz timing)'}[e.code] || e.message);
const safe = fn => async (...a) => { try { return await fn(...a); } catch (e) { console.error(e); toast(errText(e)); } };
let user = null, profile = null, registering = false, timer = null;
const show = html => { clearInterval(timer); window.onbeforeunload = null; root.innerHTML = html; window.scrollTo(0, 0); };
const bar = () => { $('#bar').innerHTML = user ? `<span>👤 ${esc(profile?.username || '')}${profile?.role === 'teacher' ? ' <span class="tag live">Teacher</span>' : ''}</span><button class="btn ghost sm" id="out">Logout</button>` : ''; if (user) $('#out').onclick = () => signOut(auth); };

/* ---------- Auth ---------- */
function authScreen(mode = 'login') {
  const L = mode === 'login';
  show(`<div class="card narrow"><h2>${L ? 'Login' : 'Student Registration'}</h2><form id="f">
    ${L ? '' : '<label>Username<input name="username" required minlength="3" maxlength="30"></label>'}
    <label>Email<input name="email" type="email" required></label>
    <label>Password<input name="password" type="password" required minlength="6"></label>
    <button class="btn" style="width:100%">${L ? 'Login' : 'Register'}</button></form>
    <p class="muted center">${L ? 'New student? <a href="#" id="sw">Register</a>' : 'Already registered? <a href="#" id="sw">Login</a>'}</p></div>`);
  $('#sw').onclick = e => { e.preventDefault(); authScreen(L ? 'register' : 'login'); };
  $('#f').onsubmit = async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)), b = e.target.querySelector('button'); b.disabled = true;
    try {
      if (L) await signInWithEmailAndPassword(auth, d.email, d.password);
      else {
        registering = true;
        const c = await createUserWithEmailAndPassword(auth, d.email, d.password);
        await setDoc(doc(db, 'users', c.user.uid), { username: d.username.trim(), email: d.email, role: 'student' });
        registering = false; route(c.user);
      }
    } catch (err) { registering = false; toast(errText(err)); b.disabled = false; }
  };
}
const route = safe(async u => {
  user = u;
  if (!u) { profile = null; bar(); return authScreen(); }
  let s = await getDoc(doc(db, 'users', u.uid)), p = s.exists() && s.data();
  if (!p) { p = { username: (u.email || 'student').split('@')[0], email: u.email, role: 'student' }; await setDoc(doc(db, 'users', u.uid), p); }
  profile = p; bar(); p.role === 'teacher' ? dashboard() : studentHome();
});
onAuthStateChanged(auth, u => { if (!registering) route(u); });

/* ---------- Student ---------- */
function studentHome() {
  show(`<div class="card narrow"><h2>Join a quiz</h2><form id="f"><label>Quiz code<input name="code" required maxlength="10" autocomplete="off" style="text-transform:uppercase" placeholder="e.g. K7M2QX"></label><button class="btn" style="width:100%">Join</button></form></div>`);
  $('#f').onsubmit = safe(async e => {
    e.preventDefault(); const code = new FormData(e.target).get('code').trim().toUpperCase();
    const r = await getDocs(query(collection(db, 'quizzes'), where('code', '==', code)));
    if (r.empty) return toast('No quiz found with that code');
    openQuiz({ id: r.docs[0].id, ...r.docs[0].data() });
  });
}
const info = q => `<h2>${esc(q.title)}</h2><p class="muted">Starts: ${fmt(q.startTime.toMillis())}<br>Ends: ${fmt(q.endTime.toMillis())}${q.duration ? `<br>Time limit: ${q.duration} min` : ''}<br>${q.negative ? `Negative marking: −${q.penalty} per wrong answer` : 'No negative marking'}</p>`;
const openQuiz = safe(async q => {
  const s = q.startTime.toMillis(), e = q.endTime.toMillis(), now = Date.now();
  if (now >= e) return standings(q, studentHome);
  const sub = await getDoc(doc(db, 'quizzes', q.id, 'submissions', user.uid));
  if (sub.exists()) return show(`<div class="card narrow center"><h2>✅ Already submitted</h2><p>${esc(q.title)} standings will be available after ${fmt(e)}.</p><button class="btn" id="h">Home</button></div>`), $('#h').onclick = studentHome;
  if (now < s) {
    show(`<div class="card narrow center">${info(q)}<p>Starts in</p><p class="big" id="cd">${clock(s - now)}</p><button class="btn ghost" id="h">Back</button></div>`);
    $('#h').onclick = studentHome;
    timer = setInterval(() => { const l = s - Date.now(); if (l <= 0) { clearInterval(timer); openQuiz(q); } else $('#cd').textContent = clock(l); }, 500);
    return;
  }
  show(`<div class="card narrow center">${info(q)}<p class="muted">Once you start, the timer runs even if you leave the page.</p><button class="btn" id="go">Start quiz</button> <button class="btn ghost" id="h">Back</button></div>`);
  $('#h').onclick = studentHome; $('#go').onclick = () => startQuiz(q);
});
const startQuiz = safe(async q => {
  const qs = (await getDoc(doc(db, 'quizzes', q.id, 'content', 'questions'))).data()?.list || [];
  if (!qs.length) return toast('This quiz has no questions yet');
  const k = 't0_' + q.id + user.uid, t0 = +localStorage.getItem(k) || Date.now(); localStorage.setItem(k, t0);
  const deadline = Math.min(q.duration ? t0 + q.duration * 60000 : Infinity, q.endTime.toMillis());
  show(`<div class="sticky"><b>${esc(q.title)}</b><span class="time" id="tm"></span></div><form id="qf">${qs.map((x, i) => `<div class="card"><p><b>${i + 1}.</b> ${esc(x.text)} <small class="muted">(${x.marks} mark${x.marks == 1 ? '' : 's'})</small></p>${x.options.map((o, j) => `<label class="opt"><input type="radio" name="q${i}" value="${j}"><span>${esc(o)}</span></label>`).join('')}<a href="#" class="clr" data-i="${i}">Clear answer</a></div>`).join('')}<button class="btn" style="width:100%">Submit answers</button></form>`);
  let done = false;
  const submit = async () => {
    if (done) return; done = true; clearInterval(timer);
    const fd = new FormData($('#qf')), answers = qs.map((_, i) => fd.has('q' + i) ? +fd.get('q' + i) : -1);
    try {
      await setDoc(doc(db, 'quizzes', q.id, 'submissions', user.uid), { uid: user.uid, username: profile.username, answers, timeTaken: Math.min(Date.now(), deadline) - t0, submittedAt: serverTimestamp() });
    } catch (e) { done = false; toast(errText(e)); timer = setInterval(tick, 500); return; }
    window.onbeforeunload = null; localStorage.removeItem(k);
    show(`<div class="card narrow center"><h2>✅ Submitted</h2><p>Standings will be available after ${fmt(q.endTime.toMillis())}.</p><button class="btn" id="h">Home</button></div>`); $('#h').onclick = studentHome;
  };
  const tick = () => { const l = deadline - Date.now(); $('#tm').textContent = '⏱ ' + clock(l); if (l <= 0) submit(); };
  tick(); timer = setInterval(tick, 500); window.onbeforeunload = () => true;
  $('#qf').onsubmit = e => { e.preventDefault(); if (confirm('Submit your answers?')) submit(); };
  root.querySelectorAll('.clr').forEach(a => a.onclick = ev => { ev.preventDefault(); root.querySelectorAll(`input[name=q${a.dataset.i}]`).forEach(r => r.checked = false); });
});

/* ---------- Standings (score desc, then least time) ---------- */
const standings = safe(async (q, back) => {
  const c = n => getDoc(doc(db, 'quizzes', q.id, 'content', n));
  const [qs, ks, subs] = await Promise.all([c('questions'), c('keys'), getDocs(collection(db, 'quizzes', q.id, 'submissions'))]);
  const L = qs.data()?.list || [], K = ks.data()?.answers || [];
  const rows = subs.docs.map(d => d.data()).map(s => {
    let sc = 0, ok = 0, bad = 0;
    L.forEach((x, i) => { const a = s.answers[i]; if (a == null || a < 0) return; if (a === K[i]) { sc += x.marks; ok++; } else { bad++; if (q.negative) sc -= q.penalty; } });
    return { ...s, sc: Math.round(sc * 100) / 100, ok, bad };
  }).sort((a, b) => b.sc - a.sc || a.timeTaken - b.timeTaken);
  rows.forEach((r, i) => r.rank = i && r.sc === rows[i-1].sc && r.timeTaken === rows[i-1].timeTaken ? rows[i-1].rank : i + 1);
  const total = L.reduce((a, x) => a + x.marks, 0);
  show(`<div class="row"><h2>🏆 ${esc(q.title)} — Standings</h2><button class="btn ghost" id="b">Back</button></div><div class="card tw"><p class="muted">Total marks: ${total} · Ranked by score, then least time</p>${rows.length ? `<table><tr><th>#</th><th>Student</th><th>Score</th><th>Right</th><th>Wrong</th><th>Time</th></tr>${rows.map(r => `<tr class="${r.uid === user.uid ? 'me' : ''}"><td>${r.rank}</td><td>${esc(r.username)}${r.uid === user.uid ? ' (you)' : ''}</td><td class="good">${r.sc}</td><td>${r.ok}</td><td>${r.bad}</td><td>${clock(r.timeTaken / 1000)}</td></tr>`).join('')}</table>` : '<p>No submissions.</p>'}</div>`);
  $('#b').onclick = back;
});

/* ---------- Teacher ---------- */
const status = q => { const n = Date.now(); return n < q.startTime.toMillis() ? ['Upcoming', 'up'] : n < q.endTime.toMillis() ? ['Live', 'live'] : ['Ended', 'end']; };
const dashboard = safe(async () => {
  const qz = (await getDocs(query(collection(db, 'quizzes'), orderBy('createdAt', 'desc')))).docs.map(d => ({ id: d.id, ...d.data() }));
  show(`<div class="row"><h2>Your quizzes</h2><button class="btn" id="new">+ New quiz</button></div>${qz.length ? '<div class="grid">' + qz.map(q => { const [t, c] = status(q); return `<div class="card"><div class="row"><b>${esc(q.title)}</b><span class="tag ${c}">${t}</span></div><p>Code: <span class="code">${q.code}</span></p><p class="muted">${fmt(q.startTime.toMillis())} → ${fmt(q.endTime.toMillis())}<br>${q.negative ? `−${q.penalty} per wrong answer` : 'No negative marking'}</p><div class="row"><button class="btn sm" data-a="q" data-id="${q.id}">Questions</button><button class="btn sm ghost" data-a="s" data-id="${q.id}">Standings</button><button class="btn sm red" data-a="d" data-id="${q.id}">Delete</button></div></div>`; }).join('') + '</div>' : '<p class="muted">No quizzes yet.</p>'}`);
  $('#new').onclick = newQuiz;
  root.querySelectorAll('[data-a]').forEach(b => b.onclick = safe(async () => {
    const q = qz.find(x => x.id === b.dataset.id), a = b.dataset.a;
    if (a === 'q') editQuestions(q); else if (a === 's') standings(q, dashboard);
    else if (confirm('Delete this quiz and all submissions?')) {
      for (const d of (await getDocs(collection(db, 'quizzes', q.id, 'submissions'))).docs) await deleteDoc(d.ref);
      for (const n of ['questions', 'keys']) await deleteDoc(doc(db, 'quizzes', q.id, 'content', n));
      await deleteDoc(doc(db, 'quizzes', q.id)); dashboard();
    }
  }));
});
function newQuiz() {
  show(`<div class="card narrow"><h2>New quiz</h2><form id="f"><label>Title<input name="title" required></label>
  <label>Start time<input type="datetime-local" name="start" required></label><label>End time<input type="datetime-local" name="end" required></label>
  <label>Time limit per student (minutes, optional)<input type="number" name="duration" min="1"></label>
  <label class="chk"><input type="checkbox" name="negative" id="neg"> Reduce marks for wrong answers</label>
  <label id="pw" hidden>Marks deducted per wrong answer<input type="number" name="penalty" step="0.05" min="0" value="0.25"></label>
  <button class="btn">Create &amp; add questions</button> <button type="button" class="btn ghost" id="c">Cancel</button></form></div>`);
  $('#neg').onchange = e => $('#pw').hidden = !e.target.checked; $('#c').onclick = dashboard;
  $('#f').onsubmit = safe(async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)), s = new Date(d.start), en = new Date(d.end);
    if (en <= s) return toast('End time must be after start time');
    let code; do { code = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random() * 32 | 0]).join(''); }
    while (!(await getDocs(query(collection(db, 'quizzes'), where('code', '==', code)))).empty);
    const q = { title: d.title.trim(), code, startTime: Timestamp.fromDate(s), endTime: Timestamp.fromDate(en), duration: d.duration ? +d.duration : 0, negative: !!d.negative, penalty: d.negative ? +d.penalty : 0, createdAt: serverTimestamp(), createdBy: user.uid };
    const r = await addDoc(collection(db, 'quizzes'), q); editQuestions({ id: r.id, ...q });
  });
}
const editQuestions = safe(async q => {
  const base = n => doc(db, 'quizzes', q.id, 'content', n);
  const L = (await getDoc(base('questions'))).data()?.list || [], K = (await getDoc(base('keys'))).data()?.answers || [];
  const save = safe(async () => { await setDoc(base('questions'), { list: L }); await setDoc(base('keys'), { answers: K }); editQuestions(q); });
  show(`<div class="row"><h2>${esc(q.title)}</h2><button class="btn ghost" id="b">← Dashboard</button></div><p>Quiz code: <span class="code">${q.code}</span> · ${L.length} question(s)</p>
  <div class="card"><h3>Add question</h3><form id="f"><label>Question<textarea name="text" rows="2" required></textarea></label>
  ${'ABCD'.split('').map((l, i) => `<label>Option ${l}<input name="o${i}" required></label>`).join('')}
  <label>Correct answer<select name="ans"><option value="0">A</option><option value="1">B</option><option value="2">C</option><option value="3">D</option></select></label>
  <label>Marks<input type="number" name="marks" value="1" min="0" step="0.5" required></label><button class="btn">Add question</button></form></div>
  ${L.map((x, i) => `<div class="card"><p><b>${i + 1}.</b> ${esc(x.text)} <small class="muted">(${x.marks} marks)</small></p>${x.options.map((o, j) => `<div class="${j === K[i] ? 'good' : ''}">${'ABCD'[j]}. ${esc(o)}${j === K[i] ? ' ✓' : ''}</div>`).join('')}<br><button class="btn sm red" data-del="${i}">Delete</button></div>`).join('')}`);
  $('#b').onclick = dashboard;
  $('#f').onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); L.push({ text: d.text.trim(), options: [0, 1, 2, 3].map(i => d['o' + i].trim()), marks: +d.marks }); K.push(+d.ans); save(); };
  root.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (confirm('Delete this question?')) { L.splice(+b.dataset.del, 1); K.splice(+b.dataset.del, 1); save(); } });
});
