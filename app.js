import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signInAnonymously, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, addDoc, deleteDoc, collection, query, where, orderBy, getDocs, updateDoc, Timestamp, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const auth = getAuth(initializeApp(firebaseConfig)), db = getFirestore();
const $ = s => document.querySelector(s), root = $('#app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = ms => new Date(ms).toLocaleString([], {dateStyle:'medium', timeStyle:'short'});
const clock = ms => { const s = Math.max(0, Math.ceil(ms/1000)); return [s/3600|0, (s/60|0)%60, s%60].map(n => String(n).padStart(2,'0')).join(':'); };
const toast = t => { const x = $('#toast'); x.textContent = t; x.classList.add('show'); setTimeout(() => x.classList.remove('show'), 3500); };
const errText = e => ({'auth/invalid-credential':'Wrong email or password','auth/email-already-in-use':'Email already registered','auth/weak-password':'Password must be at least 6 characters','auth/admin-restricted-operation':'Guest mode is off: enable Anonymous sign-in in Firebase Authentication','permission-denied':'Permission denied (check Firestore rules / quiz timing)'}[e.code] || e.message);
const safe = fn => async (...a) => { try { return await fn(...a); } catch (e) { console.error(e); toast(errText(e)); } };
let user = null, profile = null, registering = false, timer = null;
const show = html => { clearInterval(timer); window.onbeforeunload = null; root.innerHTML = html; window.scrollTo(0, 0); };
const bar = () => { $('#bar').innerHTML = user ? `<span>👤 ${esc(profile?.name || profile?.username || '')}${profile?.roll ? ' · ' + esc(profile.roll) : ''}${profile?.role === 'teacher' ? ' · Teacher' : ''}${profile?.guest ? ' · Guest' : ''}</span><button class="btn ghost sm" id="out">Logout</button>` : ''; if (user) $('#out').onclick = () => signOut(auth); };
// seeded shuffle: every student gets a different, but stable, question order
const rng = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = Math.imul(h ^ h >>> 15, 1 | h); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const order = (n, seed) => { const r = rng(seed), a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- Auth ---------- */
function authScreen(mode = 'login') {
  const L = mode === 'login';
  show(`<div class="card narrow"><div class="hero">${L ? '👋' : '🎓'}</div><h2 class="center">${L ? 'Welcome back' : 'Student Registration'}</h2><form id="f">
    ${L ? '' : '<label>Full name<input name="name" required maxlength="60"></label><label>Roll<input name="roll" required maxlength="20"></label>'}
    <label>Email<input name="email" type="email" required></label>
    <label>Password<input name="password" type="password" required minlength="6"></label>
    <button class="btn w">${L ? 'Login' : 'Register'}</button></form><button type="button" class="btn ghost w" id="gs" style="margin-top:10px">🚀 Join as guest</button>
    <p class="muted center">${L ? 'New student? <a href="#" id="sw">Register</a>' : 'Already registered? <a href="#" id="sw">Login</a>'}</p></div>`);
  $('#sw').onclick = e => { e.preventDefault(); authScreen(L ? 'register' : 'login'); }; $('#gs').onclick = guestScreen;
  $('#f').onsubmit = async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)), b = e.target.querySelector('button'); b.disabled = true;
    try {
      if (L) await signInWithEmailAndPassword(auth, d.email, d.password);
      else {
        registering = true;
        const c = await createUserWithEmailAndPassword(auth, d.email, d.password);
        await setDoc(doc(db, 'users', c.user.uid), { name: d.name.trim(), roll: d.roll.trim(), email: d.email, role: 'student' });
        registering = false; route(c.user);
      }
    } catch (err) { registering = false; toast(errText(err)); b.disabled = false; }
  };
}
function profileScreen() {
  show(`<div class="card narrow"><div class="hero">📝</div><h2 class="center">Complete your profile</h2><form id="f"><label>Full name<input name="name" required maxlength="60" value="${esc(profile.name || '')}"></label><label>Roll<input name="roll" required maxlength="20"></label><button class="btn w">Save</button></form></div>`);
  $('#f').onsubmit = safe(async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); await setDoc(doc(db, 'users', user.uid), { name: d.name.trim(), roll: d.roll.trim(), email: user.email, role: 'student' }); route(user); });
}
const route = safe(async u => {
  user = u;
  if (!u) { profile = null; bar(); return authScreen(); }
  const s = await getDoc(doc(db, 'users', u.uid));
  if (!s.exists()) { toast('This account was removed. Please contact your teacher.'); return signOut(auth); }
  profile = s.data();
  bar();
  if (profile.role === 'teacher') return dashboard();
  profile.roll ? studentHome() : profileScreen();
});
onAuthStateChanged(auth, u => { if (!registering) route(u); });

/* ---------- Student ---------- */
const studentHome = safe(async () => {
  const js = await getDocs(collection(db, 'users', user.uid, 'joined'));
  const qs = (await Promise.all(js.docs.map(async d => { const x = await getDoc(doc(db, 'quizzes', d.id)); return x.exists() ? { id: x.id, ...x.data() } : null; }))).filter(Boolean).sort((a, b) => b.startTime.toMillis() - a.startTime.toMillis());
  show(`<div class="card narrow"><div class="hero">🎯</div><h2 class="center">Join a quiz</h2><form id="f"><label>Quiz code<input name="code" required maxlength="10" autocomplete="off" style="text-transform:uppercase;text-align:center;font-size:1.3rem;letter-spacing:3px" placeholder="K7M2QX"></label><button class="btn w">Join</button></form></div>
  ${qs.length ? '<h3>My quizzes</h3><div class="grid">' + qs.map(q => { const [t, c] = status(q); return `<div class="card"><div class="row"><b>${esc(q.title)}</b><span class="tag ${c}">${t}</span></div><p class="muted">${fmt(q.startTime.toMillis())} → ${fmt(q.endTime.toMillis())}</p><button class="btn w sm" data-q="${q.id}">${c === 'end' ? '🏆 View standings' : c === 'live' ? '▶ Open quiz' : 'Open'}</button></div>`; }).join('') + '</div>' : ''}`);
  $('#f').onsubmit = e => { e.preventDefault(); joinQuiz(new FormData(e.target).get('code').trim().toUpperCase()); };
  root.querySelectorAll('[data-q]').forEach(b => b.onclick = () => openQuiz(qs.find(x => x.id === b.dataset.q)));
});
const info = q => `<h2>${esc(q.title)}</h2><p class="muted">Starts: ${fmt(q.startTime.toMillis())}<br>Ends: ${fmt(q.endTime.toMillis())}<br>⏱ ${q.qTime || 45}s per question · one question at a time<br>${q.negative ? `Negative marking: −${q.penalty} per wrong answer` : 'No negative marking'}</p>`;
const openQuiz = safe(async q => {
  const s = q.startTime.toMillis(), e = q.endTime.toMillis(), now = Date.now();
  await setDoc(doc(db, 'quizzes', q.id, 'participants', user.uid), { name: profile.name || '', roll: profile.roll || '', guest: !!profile.guest });
  if (now >= e) return standings(q, studentHome);
  if ((await getDoc(doc(db, 'quizzes', q.id, 'banned', user.uid))).exists()) { show(`<div class="card narrow center"><div class="hero">🚫</div><h2>Access denied</h2><p>The teacher has banned you from this quiz.</p><button class="btn" id="h">Home</button></div>`); return $('#h').onclick = studentHome; }
  const sub = await getDoc(doc(db, 'quizzes', q.id, 'submissions', user.uid));
  if (sub.exists()) { show(`<div class="card narrow center"><div class="hero">✅</div><h2>Already submitted</h2><p>${esc(q.title)} standings will be available after ${fmt(e)}.</p><button class="btn" id="h">Home</button></div>`); return $('#h').onclick = studentHome; }
  if (now < s) {
    show(`<div class="card narrow center">${info(q)}<p>Starts in</p><p class="big" id="cd">${clock(s - now)}</p><button class="btn ghost" id="h">Back</button></div>`);
    $('#h').onclick = studentHome;
    timer = setInterval(() => { const l = s - Date.now(); if (l <= 0) { clearInterval(timer); openQuiz(q); } else $('#cd').textContent = clock(l); }, 500);
    return;
  }
  show(`<div class="card narrow center">${info(q)}<p class="muted">You can't go back to a question, and the timer keeps running if you leave the page.</p><button class="btn" id="go">Start quiz</button> <button class="btn ghost" id="h">Back</button></div>`);
  $('#h').onclick = studentHome; $('#go').onclick = () => startQuiz(q);
});
const startQuiz = safe(async q => {
  const qs = (await getDoc(doc(db, 'quizzes', q.id, 'content', 'questions'))).data()?.list || [], n = qs.length;
  if (!n) return toast('This quiz has no questions yet');
  const T = (q.qTime || 45) * 1000, e = q.endTime.toMillis(), k = `st_${q.id}_${user.uid}`, ord = order(n, user.uid + q.id);
  let S = JSON.parse(localStorage.getItem(k) || 'null') || { idx: 0, t0: Date.now(), qEnd: Date.now() + T, ans: {} }, done = false;
  const save = () => localStorage.setItem(k, JSON.stringify(S));
  S.times = S.times || {};
  while (S.idx < n && Date.now() >= S.qEnd) { S.idx++; S.qEnd += T; }   // time passed while away
  const finish = async () => {
    if (done) return; done = true; clearInterval(timer); window.onbeforeunload = null;
    try {
      await setDoc(doc(db, 'quizzes', q.id, 'submissions', user.uid), { uid: user.uid, name: profile.name || '', roll: profile.roll, answers: qs.map((_, i) => S.ans[i] ?? -1), times: qs.map((_, i) => S.times[i] ?? 0), timeTaken: Math.min(Date.now(), e) - S.t0, submittedAt: serverTimestamp() });
    } catch (err) { done = false; toast(errText(err)); show(`<div class="card narrow center"><h2>Couldn't submit</h2><button class="btn" id="r">Retry</button></div>`); return $('#r').onclick = finish; }
    localStorage.removeItem(k);
    show(`<div class="card narrow center"><div class="hero">✅</div><h2>Submitted!</h2><p>Standings will be available after ${fmt(e)}.</p><button class="btn" id="h">Home</button></div>`); $('#h').onclick = studentHome;
  };
  const next = () => { S.idx++; S.qEnd = Date.now() + T; save(); S.idx >= n ? finish() : render(); };
  const render = () => {
    const i = ord[S.idx], x = qs[i];
    show(`<div class="row"><span class="chip">Question ${S.idx + 1} / ${n}</span><span class="timer" id="tm"></span></div><div class="prog"><i style="width:${S.idx / n * 100}%"></i></div>
    <div class="card q"><h3>${esc(x.text)}</h3><span class="muted">${x.marks} mark${x.marks == 1 ? '' : 's'}</span>
    ${x.options.map((o, j) => `<button class="opt ${S.ans[i] === j ? 'sel' : ''}" data-j="${j}"><b>${'ABCD'[j]}</b><span>${esc(o)}</span></button>`).join('')}
    <div class="row"><button class="btn ghost" id="clr">Clear</button><button class="btn" id="nx">${S.idx + 1 === n ? 'Submit ✓' : 'Next →'}</button></div></div>`);
    const paint = () => root.querySelectorAll('.opt').forEach(b => b.classList.toggle('sel', S.ans[i] === +b.dataset.j));
    root.querySelectorAll('.opt').forEach(b => b.onclick = () => { S.ans[i] = +b.dataset.j; S.times[i] = Math.min(T, Date.now() - (S.qEnd - T)); save(); paint(); });
    $('#clr').onclick = () => { delete S.ans[i]; delete S.times[i]; save(); paint(); };
    $('#nx').onclick = () => { if (S.idx + 1 < n || confirm('Submit your quiz?')) next(); };
    const tick = () => { const l = S.qEnd - Date.now(); $('#tm').textContent = '⏱ ' + Math.max(0, Math.ceil(l / 1000)) + 's'; $('#tm').classList.toggle('low', l < 10000); if (Date.now() >= e) finish(); else if (l <= 0) next(); };
    tick(); timer = setInterval(tick, 300); window.onbeforeunload = () => true;
  };
  S.idx >= n ? finish() : (save(), render());
});

/* ---------- Standings: Codeforces style (score desc, then penalty asc) ---------- */
const mmss = ms => { const s = Math.round(ms / 1000); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
const loc = ms => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const standings = safe(async (q, back) => {
  const c = n => getDoc(doc(db, 'quizzes', q.id, 'content', n));
  const [qs, ks, subs] = await Promise.all([c('questions'), c('keys'), getDocs(collection(db, 'quizzes', q.id, 'submissions'))]);
  const L = qs.data()?.list || [], K = ks.data()?.answers || [];
  const rows = subs.docs.map(d => d.data()).map(s => {
    let sc = 0, pen = 0;
    const cells = L.map((x, i) => {
      const a = s.answers[i], t = s.times?.[i] || 0;
      if (a == null || a < 0) return { st: 'n' };
      if (a === K[i]) { sc += x.marks; pen += t; return { st: 'ok', t }; }
      if (q.negative) sc -= q.penalty; return { st: 'bad' };
    });
    return { ...s, sc: Math.round(sc * 100) / 100, pen: s.times ? pen : s.timeTaken, cells };
  }).sort((a, b) => b.sc - a.sc || a.pen - b.pen);
  rows.forEach((r, i) => r.rank = i && r.sc === rows[i-1].sc && r.pen === rows[i-1].pen ? rows[i-1].rank : i + 1);
  const total = L.reduce((a, x) => a + x.marks, 0);
  const cell = x => x.st === 'ok' ? `<td class="ok">✓<small>${x.t ? mmss(x.t) : ''}</small></td>` : x.st === 'bad' ? `<td class="no">✗${q.negative ? `<small>−${q.penalty}</small>` : ''}</td>` : '<td class="na">–</td>';
  show(`<div class="row"><h2>🏆 ${esc(q.title)}</h2><div><button class="btn sm" id="dpdf">⬇ PDF</button> <button class="btn sm" id="dimg">⬇ Image</button> <button class="btn ghost sm" id="b">← Back</button></div></div><p class="muted">Total marks: ${total} · Ranked by score, then penalty (total time of correct answers, mm:ss)</p>
  ${rows.length ? `<div class="card tw"><table class="cf"><tr><th>#</th><th>Student</th><th>Score<small>penalty</small></th>${L.map((x, i) => `<th>Q${i + 1}<small>${x.marks}</small></th>`).join('')}</tr>
  ${rows.map(r => `<tr class="${r.uid === user.uid ? 'me' : ''}"><td>${r.rank}</td><td>${esc(r.name ? r.name + ' (' + r.roll + ')' : r.roll)}${r.uid === user.uid ? ' (you)' : ''}</td><td><b>${r.sc}</b><small>${mmss(r.pen)}</small></td>${r.cells.map(cell).join('')}</tr>`).join('')}
  <tr class="foot"><td colspan="3">Correct</td>${L.map((_, i) => `<td>${rows.filter(r => r.cells[i].st === 'ok').length}/${rows.length}</td>`).join('')}</tr></table></div>` : '<div class="card center">No submissions.</div>'}`);
  $('#b').onclick = back; $('#dpdf').onclick = () => exportResult(q, L, 'pdf'); $('#dimg').onclick = () => exportResult(q, L, 'img');
});

/* ---------- Teacher ---------- */
const status = q => { const n = Date.now(); return n < q.startTime.toMillis() ? ['Upcoming', 'up'] : n < q.endTime.toMillis() ? ['Live', 'live'] : ['Ended', 'end']; };
const dashboard = safe(async () => {
  const qz = (await getDocs(query(collection(db, 'quizzes'), orderBy('createdAt', 'desc')))).docs.map(d => ({ id: d.id, ...d.data() }));
  show(`<div class="row"><h2>Your quizzes</h2><div><button class="btn ghost" id="stu">👥 Students</button> <button class="btn" id="new">+ New quiz</button></div></div>${qz.length ? '<div class="grid">' + qz.map(q => { const [t, c] = status(q); return `<div class="card"><div class="row"><b>${esc(q.title)}</b><span class="tag ${c}">${t}</span></div><p>Code: <span class="code">${q.code}</span></p><p class="muted">${fmt(q.startTime.toMillis())} → ${fmt(q.endTime.toMillis())}<br>⏱ ${q.qTime || 45}s/question · ${q.negative ? `−${q.penalty} per wrong` : 'no negative marking'}</p><div class="row" style="justify-content:flex-start"><button class="btn sm" data-a="q" data-id="${q.id}">Questions</button><button class="btn sm ghost" data-a="e" data-id="${q.id}">Edit</button><button class="btn sm ghost" data-a="s" data-id="${q.id}">Standings</button><button class="btn sm ghost" data-a="p" data-id="${q.id}">Participants</button>${c === 'end' ? `<button class="btn sm ghost" data-a="r" data-id="${q.id}">Reuse</button>` : ''}<button class="btn sm red" data-a="d" data-id="${q.id}">Delete</button></div></div>`; }).join('') + '</div>' : '<div class="card center muted">No quizzes yet.</div>'}`);
  $('#new').onclick = () => newQuiz(qz); $('#stu').onclick = () => studentsPage(qz);
  root.querySelectorAll('[data-a]').forEach(b => b.onclick = safe(async () => {
    const q = qz.find(x => x.id === b.dataset.id), a = b.dataset.a;
    if (a === 'q') editQuestions(q); else if (a === 'e') editQuiz(q); else if (a === 's') standings(q, dashboard); else if (a === 'p') participantsPage(q, qz); else if (a === 'r') newQuiz(qz, q.id);
    else if (confirm('Delete this quiz and all submissions?')) {
      for (const d of (await getDocs(collection(db, 'quizzes', q.id, 'submissions'))).docs) await deleteDoc(d.ref);
      for (const n of ['questions', 'keys']) await deleteDoc(doc(db, 'quizzes', q.id, 'content', n));
      await deleteDoc(doc(db, 'quizzes', q.id)); dashboard();
    }
  }));
});
const fields = v => `<label>Title<input name="title" required value="${esc(v.title || '')}"></label>
  <label>Start time<input type="datetime-local" name="start" required value="${v.startTime ? loc(v.startTime.toMillis()) : ''}"></label>
  <label>End time<input type="datetime-local" name="end" required value="${v.endTime ? loc(v.endTime.toMillis()) : ''}"></label>
  <label>Time per question (seconds)<input type="number" name="qTime" min="10" max="600" value="${v.qTime || 45}" required></label>
  <label class="chk"><input type="checkbox" name="negative" id="neg" ${v.negative ? 'checked' : ''}> Reduce marks for wrong answers</label>
  <label id="pw" ${v.negative ? '' : 'hidden'}>Marks deducted per wrong answer<input type="number" name="penalty" step="0.05" min="0" value="${v.penalty || 0.25}"></label>`;
const parseQ = d => { const s = new Date(d.start), e = new Date(d.end); if (e <= s) { toast('End time must be after start time'); return null; } return { title: d.title.trim(), startTime: Timestamp.fromDate(s), endTime: Timestamp.fromDate(e), qTime: +d.qTime, negative: !!d.negative, penalty: d.negative ? +d.penalty : 0 }; };
const bindNeg = () => $('#neg').onchange = e => $('#pw').hidden = !e.target.checked;
function newQuiz(qz, pre) {
  const ended = qz.filter(q => status(q)[1] === 'end');
  show(`<div class="card narrow"><h2>New quiz</h2><form id="f"><label>Copy questions from a previous ended quiz (optional)<select id="src"><option value="">— Start empty —</option>${ended.map(q => `<option value="${q.id}">${esc(q.title)} (${fmt(q.endTime.toMillis())})</option>`).join('')}</select></label>
  ${fields({})}<button class="btn">Create &amp; add questions</button> <button type="button" class="btn ghost" id="c">Cancel</button></form></div>`);
  bindNeg(); $('#c').onclick = dashboard;
  const f = $('#f');
  $('#src').onchange = e => { const s = ended.find(x => x.id === e.target.value); if (!s) return; f.elements.title.value = s.title + ' (copy)'; f.elements.qTime.value = s.qTime || 45; f.elements.negative.checked = !!s.negative; f.elements.penalty.value = s.penalty || 0.25; $('#pw').hidden = !s.negative; };
  if (pre) { $('#src').value = pre; $('#src').onchange({ target: { value: pre } }); }
  f.onsubmit = safe(async e => {
    e.preventDefault(); const v = parseQ(Object.fromEntries(new FormData(f))); if (!v) return;
    let code; do { code = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random() * 32 | 0]).join(''); }
    while (!(await getDocs(query(collection(db, 'quizzes'), where('code', '==', code)))).empty);
    const q = { ...v, code, createdAt: serverTimestamp(), createdBy: user.uid }, r = await addDoc(collection(db, 'quizzes'), q), src = $('#src').value;
    if (src) for (const n of ['questions', 'keys']) { const s = await getDoc(doc(db, 'quizzes', src, 'content', n)); if (s.exists()) await setDoc(doc(db, 'quizzes', r.id, 'content', n), s.data()); }
    editQuestions({ id: r.id, ...q });
  });
}
function editQuiz(q) {
  show(`<div class="card narrow"><h2>Edit quiz</h2><p class="muted">Code: <span class="code">${q.code}</span></p><form id="f">${fields(q)}<button class="btn">Save changes</button> <button type="button" class="btn ghost" id="c">Cancel</button></form></div>`);
  bindNeg(); $('#c').onclick = dashboard;
  $('#f').onsubmit = safe(async e => { e.preventDefault(); const v = parseQ(Object.fromEntries(new FormData(e.target))); if (!v) return; await updateDoc(doc(db, 'quizzes', q.id), v); toast('Saved'); dashboard(); });
}
const editQuestions = safe(async (q, ei = null) => {
  const base = n => doc(db, 'quizzes', q.id, 'content', n), ed = ei !== null;
  const L = (await getDoc(base('questions'))).data()?.list || [], K = (await getDoc(base('keys'))).data()?.answers || [];
  const x = ed ? L[ei] : { text: '', options: ['', '', '', ''], marks: 1 }, ka = ed ? K[ei] : 0;
  const save = safe(async () => { await setDoc(base('questions'), { list: L }); await setDoc(base('keys'), { answers: K }); editQuestions(q); });
  show(`<div class="row"><h2>${esc(q.title)}</h2><button class="btn ghost" id="b">← Dashboard</button></div><p>Quiz code: <span class="code">${q.code}</span> · ${L.length} question(s) · ⏱ ${q.qTime || 45}s each</p>
  ${Date.now() >= q.startTime.toMillis() ? '<p class="muted">⚠ This quiz has started — changing questions or answers changes the scores.</p>' : ''}
  <div class="card"><h3>${ed ? 'Edit question ' + (ei + 1) : 'Add question'}</h3><form id="f"><label>Question<textarea name="text" rows="2" required>${esc(x.text)}</textarea></label>
  ${[0, 1, 2, 3].map(i => `<label>Option ${'ABCD'[i]}<input name="o${i}" required value="${esc(x.options[i])}"></label>`).join('')}
  <label>Correct answer<select name="ans">${[0, 1, 2, 3].map(i => `<option value="${i}" ${i === ka ? 'selected' : ''}>${'ABCD'[i]}</option>`).join('')}</select></label>
  <label>Marks<input type="number" name="marks" value="${x.marks}" min="0" step="0.5" required></label><button class="btn">${ed ? 'Save changes' : 'Add question'}</button>${ed ? ' <button type="button" class="btn ghost" id="cx">Cancel</button>' : ''}</form></div>
  ${L.map((y, i) => `<div class="card"><p><b>${i + 1}.</b> ${esc(y.text)} <small class="muted">(${y.marks} marks)</small></p>${y.options.map((o, j) => `<div class="${j === K[i] ? 'good' : ''}">${'ABCD'[j]}. ${esc(o)}${j === K[i] ? ' ✓' : ''}</div>`).join('')}<br><button class="btn sm ghost" data-ed="${i}">Edit</button> <button class="btn sm red" data-del="${i}">Delete</button></div>`).join('')}`);
  $('#b').onclick = dashboard; if (ed) $('#cx').onclick = () => editQuestions(q);
  $('#f').onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)), item = { text: d.text.trim(), options: [0, 1, 2, 3].map(i => d['o' + i].trim()), marks: +d.marks }; if (ed) { L[ei] = item; K[ei] = +d.ans; } else { L.push(item); K.push(+d.ans); } save(); };
  root.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => editQuestions(q, +b.dataset.ed));
  root.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (confirm('Delete this question?')) { L.splice(+b.dataset.del, 1); K.splice(+b.dataset.del, 1); save(); } });
});

/* ---------- Guest mode, joining, student management ---------- */
const joinQuiz = safe(async code => {
  const r = await getDocs(query(collection(db, 'quizzes'), where('code', '==', code)));
  if (r.empty) return toast('No quiz found with that code');
  const q = { id: r.docs[0].id, ...r.docs[0].data() };
  await setDoc(doc(db, 'users', user.uid, 'joined', q.id), { title: q.title, code: q.code, at: serverTimestamp() });
  openQuiz(q);
});
function guestScreen() {
  show(`<div class="card narrow"><div class="hero">🚀</div><h2 class="center">Join as guest</h2><p class="muted center">No account needed — just your name, roll and the quiz code.</p><form id="f"><label>Full name<input name="name" required maxlength="60"></label><label>Roll<input name="roll" required maxlength="20"></label><label>Quiz code<input name="code" required maxlength="10" autocomplete="off" style="text-transform:uppercase"></label><button class="btn w">Join quiz</button></form><p class="center"><a href="#" id="bk">← Back to login</a></p></div>`);
  $('#bk').onclick = e => { e.preventDefault(); authScreen(); };
  $('#f').onsubmit = async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)), b = e.target.querySelector('button'); b.disabled = true;
    try {
      registering = true;
      const c = await signInAnonymously(auth);
      profile = { name: d.name.trim(), roll: d.roll.trim(), role: 'student', guest: true };
      await setDoc(doc(db, 'users', c.user.uid), profile);
      registering = false; user = c.user; bar();
      await joinQuiz(d.code.trim().toUpperCase());
    } catch (err) { toast(errText(err)); } finally { registering = false; b.disabled = false; }
  };
}
const studentsPage = safe(async (qz, qid) => {
  qid = qid || qz[0]?.id;
  const us = (await getDocs(query(collection(db, 'users'), where('role', '==', 'student')))).docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.roll || '').localeCompare(b.roll || '', undefined, { numeric: true }));
  const bans = qid ? new Set((await getDocs(collection(db, 'quizzes', qid, 'banned'))).docs.map(d => d.id)) : new Set();
  show(`<div class="row"><h2>👥 Students (${us.length})</h2><button class="btn ghost" id="b">← Dashboard</button></div>
  <div class="card"><label>Exam for bans<select id="qs">${qz.map(q => `<option value="${q.id}" ${q.id === qid ? 'selected' : ''}>${esc(q.title)} (${q.code})</option>`).join('')}</select></label><input id="flt" placeholder="🔍 Search name, roll or email"></div>
  <div class="card tw"><table><tr><th>Name</th><th>Roll</th><th>Account</th><th></th></tr>${us.map(u => `<tr data-s="${esc(((u.name || '') + ' ' + (u.roll || '') + ' ' + (u.email || '')).toLowerCase())}"><td>${esc(u.name || '')}</td><td>${esc(u.roll || '')}</td><td>${u.guest ? '<span class="tag up">Guest</span>' : esc(u.email || '')}</td><td><button class="btn sm ghost" data-e="${u.id}">Edit</button> <button class="btn sm red" data-d="${u.id}">Delete</button> ${qid ? `<button class="btn sm ${bans.has(u.id) ? '' : 'red'}" data-b="${u.id}">${bans.has(u.id) ? 'Unban' : 'Ban'}</button>` : ''}</td></tr>`).join('')}</table></div>`);
  root.querySelectorAll('[data-d]').forEach(b => b.onclick = safe(async () => {
    const u = us.find(x => x.id === b.dataset.d);
    if (!confirm(`Delete ${u.name || ''} (${u.roll || ''}) permanently? Their submissions will be removed too.`)) return;
    for (const q of qz) for (const c of ['submissions', 'banned', 'participants']) await deleteDoc(doc(db, 'quizzes', q.id, c, u.id));
    for (const j of (await getDocs(collection(db, 'users', u.id, 'joined'))).docs) await deleteDoc(j.ref);
    await deleteDoc(doc(db, 'users', u.id)); toast('Student deleted'); studentsPage(qz, qid);
  }));
  $('#b').onclick = dashboard; $('#qs').onchange = e => studentsPage(qz, e.target.value);
  $('#flt').oninput = e => root.querySelectorAll('tr[data-s]').forEach(r => r.hidden = !r.dataset.s.includes(e.target.value.toLowerCase()));
  root.querySelectorAll('[data-e]').forEach(b => b.onclick = () => editStudent(us.find(u => u.id === b.dataset.e), () => studentsPage(qz, qid), qz));
  root.querySelectorAll('[data-b]').forEach(b => b.onclick = safe(async () => {
    const id = b.dataset.b, ref = doc(db, 'quizzes', qid, 'banned', id);
    if (bans.has(id)) await deleteDoc(ref);
    else { if (!confirm('Ban this student from this exam? Their submission (if any) will be removed.')) return; await setDoc(ref, { at: serverTimestamp() }); await deleteDoc(doc(db, 'quizzes', qid, 'submissions', id)); }
    studentsPage(qz, qid);
  }));
});
function editStudent(u, back, qz) {
  show(`<div class="card narrow"><h2>Edit student</h2><p class="muted">${u.guest ? 'Guest account' : esc(u.email || '')}</p><form id="f"><label>Name<input name="name" required value="${esc(u.name || '')}"></label><label>Roll<input name="roll" required value="${esc(u.roll || '')}"></label><button class="btn">Save</button> <button type="button" class="btn ghost" id="c">Cancel</button></form></div>`);
  $('#c').onclick = back;
  $('#f').onsubmit = safe(async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)), v = { name: d.name.trim(), roll: d.roll.trim() };
    await updateDoc(doc(db, 'users', u.id), v);
    for (const q of qz) for (const c of ['submissions', 'participants']) { const r = doc(db, 'quizzes', q.id, c, u.id); if ((await getDoc(r)).exists()) await updateDoc(r, v); }
    toast('Saved'); back();
  });
}

/* ---------- Participants of a quiz ---------- */
const participantsPage = safe(async (q, qz) => {
  const g = n => getDocs(collection(db, 'quizzes', q.id, n));
  const [ps, ss, bs] = await Promise.all([g('participants'), g('submissions'), g('banned')]);
  const done = new Set(ss.docs.map(d => d.id)), bans = new Set(bs.docs.map(d => d.id));
  const rows = ps.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.roll || '').localeCompare(b.roll || '', undefined, { numeric: true }));
  const st = u => bans.has(u.id) ? '<span class="tag end">Banned</span>' : done.has(u.id) ? '<span class="tag live">Submitted</span>' : '<span class="tag up">Not submitted</span>';
  show(`<div class="row"><h2>🙋 ${esc(q.title)} — participants</h2><div><button class="btn ghost sm" id="rf">↻ Refresh</button> <button class="btn ghost sm" id="b">← Dashboard</button></div></div>
  <p class="muted">${rows.length} joined · ${done.size} submitted · ${bans.size} banned</p>
  <div class="card tw">${rows.length ? `<table><tr><th>Name</th><th>Roll</th><th>Type</th><th>Status</th><th></th></tr>${rows.map(u => `<tr><td>${esc(u.name || '')}</td><td>${esc(u.roll || '')}</td><td>${u.guest ? 'Guest' : 'Student'}</td><td>${st(u)}</td><td><button class="btn sm ${bans.has(u.id) ? '' : 'red'}" data-b="${u.id}">${bans.has(u.id) ? 'Unban' : 'Ban'}</button></td></tr>`).join('')}</table>` : '<p class="muted center">Nobody has joined yet.</p>'}</div>`);
  $('#b').onclick = dashboard; $('#rf').onclick = () => participantsPage(q, qz);
  root.querySelectorAll('[data-b]').forEach(b => b.onclick = safe(async () => {
    const id = b.dataset.b, ref = doc(db, 'quizzes', q.id, 'banned', id);
    if (bans.has(id)) await deleteDoc(ref);
    else { if (!confirm('Ban this student from this exam? Their submission (if any) will be removed.')) return; await setDoc(ref, { at: serverTimestamp() }); await deleteDoc(doc(db, 'quizzes', q.id, 'submissions', id)); }
    participantsPage(q, qz);
  }));
});

/* ---------- Export standings as PDF / image ---------- */
const loadJs = src => new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const x = document.createElement('script'); x.src = src; x.onload = res; x.onerror = () => rej(new Error('Could not load the export library (check your internet)')); document.head.appendChild(x); });
const exportResult = safe(async (q, L, kind) => {
  const tbl = root.querySelector('table.cf'); if (!tbl) return toast('No results to export');
  toast('Preparing download…');
  await loadJs('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
  const total = L.reduce((a, x) => a + x.marks, 0), per = q.qTime || 45, rep = document.createElement('div');
  rep.className = 'report';
  rep.innerHTML = `<h1>${esc(q.title)}</h1><div class="meta"><span>📝 Total questions: <b>${L.length}</b></span><span>⏱ Total time: <b>${mmss(L.length * per * 1000)} min</b> (${per}s each)</span><span>🎯 Total marks: <b>${total}</b></span></div>
  <p class="muted">${fmt(q.startTime.toMillis())} → ${fmt(q.endTime.toMillis())} · ${q.negative ? '−' + q.penalty + ' per wrong answer' : 'No negative marking'}</p>${tbl.outerHTML.replace(/ \(you\)/g, '').replace(/class="me"/g, '')}<p class="muted">ARB Quiz App</p>`;
  document.body.appendChild(rep);
  try {
    const cv = await html2canvas(rep, { scale: 2, backgroundColor: '#ffffff', windowWidth: rep.scrollWidth + 60, onclone: d => { const r = d.querySelector('.report'); r.style.left = '0'; } });
    const name = (q.title.replace(/[^\w]+/g, '_') || 'quiz') + '_result';
    if (kind === 'img') { const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = name + '.png'; a.click(); }
    else {
      await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      const w = cv.width / 2, h = cv.height / 2, pdf = new window.jspdf.jsPDF({ orientation: w > h ? 'l' : 'p', unit: 'px', format: [w, h], hotfixes: ['px_scaling'] });
      pdf.addImage(cv.toDataURL('image/png'), 'PNG', 0, 0, w, h); pdf.save(name + '.pdf');
    }
  } finally { rep.remove(); }
});
