# മദ്രസ അഞ്ചാം ക്ലാസ് — GitHub Pages version

One page, both logins (Muhammed's choice, 2027-01-01):

- **Students:** `index.html` → “വിദ്യാർത്ഥി ലോഗിൻ” — register with a self-made 4-digit PIN;
  next time PIN only (student saved on the phone, PIN/token never saved).
  Older students without a PIN use “PIN ഇല്ലേ? ആദ്യം PIN ഉണ്ടാക്കൂ” once (roll + mobile).
- **Teachers (all ustads, same login):** `index.html` → “ഉസ്താദ് ലോഗിൻ”, or `teachers.html`.
  Username `MHM CLASS 5` + the shared password Muhammed created (never stored in code).
  Login is saved (token only, 30 days); logout is the only way back to the login screen.
  Dashboard can add students (name, roll, mobile, PIN) and remove a student
  (confirm first; their marks/voices/feedback rows are removed too).

> ⚠️ After editing `code.gs`, redeploy it in Apps Script
> (**Deploy → Manage deployments → Edit → New version**) or PIN/add/remove will not work live.
> The `pinHash` column is added to the Students sheet automatically on first call.

Backend is Google Apps Script + a Google Sheet (free). GitHub Pages only hosts the pages.

> ⚠️ `code.gs` contains the question answers. Keep it ONLY inside the Apps Script editor.
> Never upload `code.gs` to a public GitHub repo (`.gitignore` already excludes it).

## Deployment steps (exact)

### 1. Create the Google Sheet + Apps Script
1. Go to <https://sheets.new> and name the sheet **Madrassa Class 5 Records**.
2. In the sheet: **Extensions → Apps Script**.
3. Delete the sample code, paste the whole contents of `code.gs`, and save (💾).
4. Check `START_DATE` at the top of `code.gs` (Day 1 of the 10-day plan, currently `2026-12-29`). Change it if Day 1 is a different date.

### 2. Set the shared teachers password (once)
1. In `code.gs`, find `setupTeacherPassword()` and replace `"CHANGE_ME"` with the shared password all ustads will use (6+ characters).
2. Select `setupTeacherPassword` in the function dropdown and click **Run**. Approve the permissions Google asks for.
3. After it runs, **delete the password text** from `setupTeacherPassword()` (put `"CHANGE_ME"` back) and save. The password is stored only as a salted hash in Script Properties.

### 3. Deploy as a web app
1. In Apps Script: **Deploy → New deployment**.
2. Type: **Web app**.
3. Execute as: **Me**. Who has access: **Anyone**.
4. Click **Deploy** and copy the **Web app URL** (ends with `/exec`).
5. Open `config.js` in this folder and replace `PASTE_APPS_SCRIPT_WEB_APP_URL_HERE` with that URL.

> If you later edit `code.gs`, use **Deploy → Manage deployments → Edit → New version** so the same URL keeps working.

### 4. Push to GitHub Pages
1. Create a new GitHub repository, e.g. `madrassa-class-5`.
2. Upload these files only: `index.html`, `teachers.html`, `app.js`, `teachers.js`, `style.css`, `config.js`, `README.md`, `.gitignore`.
   **Do NOT upload `code.gs`.**
3. Repo **Settings → Pages → Build and deployment**: Source = **Deploy from a branch**, Branch = `main`, folder = `/ (root)`. Save.
4. After a minute, the links are:
   - Students: `https://<github-username>.github.io/madrassa-class-5/`
   - Teachers: `https://<github-username>.github.io/madrassa-class-5/teachers.html`

### 5. Test before sending
1. Open the students link on a phone, register a test student, answer questions, check Yaseen / Haddad / marks.
2. Open `teachers.html`, log in with `MHM CLASS 5` + shared password, check the test student appears, send a feedback note, and confirm the student sees it.
3. Delete the test student row from the Sheet if you want a clean start.
4. Send the students link to parents/students; send `teachers.html` link + login only to ustads.

## How it works
- 92 real questions (23 each: ദുറൂസുൽ ഇസ്‌ലാം 1, ദുറൂസുൽ ഇസ്‌ലാം 2, തജ്‌വീദ്, ഫിഖ്ഹ്) live only in `code.gs`; grading is server-side. The web pages never contain answers.
- 10-day plan: Days 1–4 one subject (23 questions), Days 5–8 mixed + wrong answers repeat, Day 9 model exam (40), Day 10 wrong answers only.
- Surah Yaseen: daily 10 ayat **numbers only** (1–10 … 81–83, Day 10 full). Wrong ayat stay in a repeat list until marked correct.
- Haddad: full Ratibul Haddad every day, Days 1–10 schedule. Qur'an recitation self-check. Text feedback only, no voice.
- Records save in the Google Sheet tabs: `Students`, `Logs`, `Quiz`, `Repeats`, `Feedback`.
- Teacher login locks for 15 minutes after 5 wrong tries.
