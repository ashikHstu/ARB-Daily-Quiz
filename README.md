# QuizHub — Firebase Quiz App (HTML + CSS + JavaScript)

## 1. Create the Firebase project
1. Go to https://console.firebase.google.com → **Add project** → name it → create (Analytics not needed).
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save.**
3. **Build → Firestore Database → Create database** → choose a location → **Production mode** → Create.
4. **Project settings (gear) → Your apps → Web icon `</>`** → register app → copy the `firebaseConfig` values.
5. Paste them into `firebase-config.js`.

## 2. Publish security rules
Firestore Database → **Rules** tab → replace everything with the contents of `firestore.rules` → **Publish**.
(These rules make the teacher role impossible to self-assign, hide questions until the quiz starts, and hide the answer key until the quiz ends.)

## 3. Create YOUR teacher account (only you, via database)
1. Authentication → **Users → Add user** → your email + password. Copy the **User UID**.
2. Firestore → **Start collection** `users` → Document ID = **the UID you copied** → fields (all strings):
   - `username` = your name
   - `email` = your email
   - `role` = `teacher`
3. Log in on the app with that email/password. You'll see the teacher dashboard. (Repeat for any other teacher.)

## 4. Run it
Modules need a web server (double-clicking index.html won't work):
- VS Code → "Live Server" extension → Go Live, **or**
- Terminal in this folder: `npx serve` (or `python -m http.server 8000`) and open the URL.

## 5. Deploy free (optional)
`npm i -g firebase-tools` → `firebase login` → `firebase init hosting` (public dir: `.`, single-page app: No) → `firebase deploy`. Share the resulting URL with students.

## How to use
- **Teacher:** New quiz → title, start/end time, optional time limit, tick "Reduce marks for wrong answers" and set the deduction → add questions → give students the 6-letter code. Unanswered questions never lose marks. Standings button shows the ranking (also visible to students after the end time).
- **Student:** Register (username, email, password) → Login → enter code → Start when the quiz is live → Submit (auto-submits when time is up). After the end time, entering the code shows the standings.

## Notes
- Ranking = highest score, then least time taken. Time is measured in the student's browser, so it's reliable for classroom use but not tamper-proof.
- Scores are computed in the browser from the answer key, which Firestore only releases after the quiz ends, so students can't read answers during the exam.
- Free Spark plan is enough; no Cloud Functions needed.
