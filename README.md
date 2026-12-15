# LeJa – Learn Japanese the Easy Way

A **frontend-only** Japanese-learning web app: vocabulary lessons, speaking practice with browser speech
recognition, handwriting on a canvas with real handwriting recognition, spelling games, daily tasks and
timed tests. There is **no backend and no database** — everything runs in the browser, and progress is
saved in LocalStorage.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
```

Demo login: **demo@leja.com** / **LeJa123** (or register a new account — the "Use demo" button fills it in).

Other scripts:

| Script | What it does |
|---|---|
| `npm run build` | Type-check and build static files into `dist/` (deploy them to any static host) |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | TypeScript only |
| `npm test` | Self-test: vocabulary, answer checking, form validation and the learning engines |

Requires Node.js 20+ for development only; the built app is plain static files.

## Stack

React 19 · TypeScript · Tailwind CSS 4 · Framer Motion · Lucide icons · React Router · Vite ·
HTML5 Canvas (handwriting) · Web Speech API (pronunciation + speech recognition) · LocalStorage.

## Demo authentication — not secure

Login and registration are simulated in the browser to demonstrate the flows (validation, show/hide
password, success and error messages, "keep me logged in", logout, profile). Accounts are stored in
LocalStorage with only a non-cryptographic hash of the password, nothing is verified by a server, and
anyone with access to the browser can read or change the data. **Do not use a real password.** The app
says this on the login page and the profile page.

- `localStorage["leja:users"]` – accounts (the demo account is created automatically)
- `localStorage["leja:session"]` – logged-in user (SessionStorage instead when "keep me logged in" is off)
- `localStorage["leja:data:<userId>"]` – that user's progress

## Progress and scores

Progress lives in React state (`ProgressContext`) and is persisted to LocalStorage after every change:
total and daily points, streaks, completed lessons and tasks, test results, word history, level and
preferences. Old answered questions and tests are pruned automatically to keep storage small; running
totals keep accuracy correct.

**Profile → Your data** has **Reset progress** (wipes scores, streaks, lessons, tasks, tests; keeps the
account and preferences) and **Delete account**. Clearing the browser's site data also clears everything.

| Activity | Points |
|---|---:|
| Correct spelling answer | 10 |
| Correct vocabulary answer (lesson tests, quizzes, Speak "type it" / "listen") | 10 |
| Correct handwriting answer | up to 20 (by correct characters) |
| Correct speaking (microphone) exercise | 20 |
| Complete a lesson (at least half new words) | 20 |
| Complete a daily task | 20 |
| Pass a level test | 50 bonus (once per level per day) |

Only the first attempt at a question scores; each reward has a unique key so it can't be claimed twice.
Because everything runs in the browser these rules guide honest learners — they are not anti-cheat.

## Sections

All six work independently:

- **Speak Japanese** — *Say it* (microphone + speech recognition, scored by similarity), *Type it*
  (English ⇄ Japanese) and *Listen* (hear and type). Difficulty and category filters.
- **Write Japanese** — one canvas box per character; finger, mouse or stylus. Undo, Clear, Submit.
  Shows recognised characters, the correct answer, per-character accuracy and a score out of 20.
- **Learn Japanese** — 15 categories × JLPT level; cards with Japanese / romaji / English toggles,
  pronunciation, auto-play, mark learned / difficult, then an optional quick test.
- **Spell Japanese** — English → Japanese, Japanese → Romaji, Romaji → Japanese, Missing Character,
  Multiple Choice, Fill in the Blanks, plus Mixed.
- **Tasks** — five daily tasks with a brief, required score, reward and results; daily target and streak.
- **Tests** — 10/20/30/50 questions with 5/10/15/25-minute timers, auto-submit at zero, autosave/resume,
  results with weak areas, comparison with your previous attempt, full solutions and Retake. Passing a
  20+ question level test (70%) unlocks the next JLPT level.

No Japanese keyboard is needed: answer fields convert romaji to kana as you type.

## Speech and handwriting — what is real

- **Pronunciation audio** uses the browser's `speechSynthesis` with a Japanese voice. If the device has no
  Japanese voice, the Speak page says so (Chrome and Edge include one).
- **Speech recognition** uses the browser's `SpeechRecognition` (`ja-JP`) — Chrome, Edge and Safari. Where
  it is unavailable, *Say it* is disabled with an explanation and the speaking task falls back to
  listen-and-type. Chrome's recognition sends audio to Google.
- **Handwriting recognition** — no Japanese handwriting model is small enough to bundle into a web page,
  so the browser sends the stroke coordinates (not an image) directly to **Google Input Tools'**
  handwriting engine, the recogniser behind Google's handwriting keyboards. It needs no key or server, but
  it is **not an officially supported public API** and may change or be rate-limited. If it can't be
  reached (offline, blocked by an extension), the Write page says the answer was not graded — it never
  pretends to grade. Code: `src/utils/handwriting.ts`.

## Project structure

```
src/
  App.tsx, main.tsx      Routes and providers
  types.ts               Shared types, task definitions, scoring table
  components/            UI kit, KanaInput, QuestionView, Feedback, HandwritingCanvas, TaskPanel…
  pages/                 Welcome, Auth, Onboarding, Dashboard, Speak, Write, Learn, Spell, Tasks,
                         Tests, TestTake, Progress, Profile
  layouts/AppLayout.tsx  App shell, navigation, points pill
  context/               AuthContext (demo login), ProgressContext (scores, streak, stats)
  hooks/                 usePractice (question → answer → score loop), useTheme
  data/
    vocabulary.ts        Categories, levels and word lists (N5–N1)
    hiragana.ts, katakana.ts, kanji.ts
  utils/
    storage.ts           LocalStorage persistence (with in-memory fallback)
    auth.ts              Demo accounts and sessions
    validation.ts        Answer checking (kana / kanji / romaji / English / pronunciation) + form validation
    scoring.ts           Points ledger, streaks, accuracy, statistics
    questionEngine.ts    Question generation and grading for Speak / Spell / Write
    lessons.ts           Lessons for the Learn section
    taskEngine.ts        Daily tasks
    testEngine.ts        Level / lesson / quiz / placement tests, timer, results
    handwriting.ts       Handwriting recogniser client
    speech.ts            Text-to-speech and speech recognition hooks
    selftest.ts          `npm test`
```

## Adding vocabulary

Add lines to the relevant category in `src/data/vocabulary.ts` (or `kanji.ts`):

```
kana[;alternative kana]|kanji (optional)|meaning[;alternative meanings]|N5
```

Romaji is generated automatically. Run `npm test` afterwards.
