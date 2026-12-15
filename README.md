# LeJa – Learn Japanese the Easy Way

A full-stack Japanese-learning web app for beginners: vocabulary lessons, speaking with real speech
recognition, handwriting with real handwriting recognition, spelling games, daily tasks and timed
JLPT-style tests. Everything shares one scoring and progress database.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000 (API + web app on one port)
```

Production:

```bash
cp .env.example .env   # set SESSION_SECRET to a long random string
npm run build
npm start
```

Other scripts: `npm test` (vocabulary + answer-checker self-test), `npm run typecheck`,
`npm run dev:watch` (auto-restart the server on changes).

Requires Node.js 20+.

## Stack

| Layer | Choice |
|---|---|
| Frontend | React 19, TypeScript, Tailwind CSS 4, Framer Motion, Lucide icons, React Router |
| Backend | Node.js + Express (served on the same port as the app; Vite middleware in dev) |
| Database | SQLite via `better-sqlite3` (file at `data/leja.db`, created automatically) |
| Auth | Email + password (scrypt hashes), HMAC-signed httpOnly session cookie |
| Kana input | `wanakana` (romaji → kana while typing, romaji generation) |
| TTS | Web Speech API `speechSynthesis` with a Japanese voice |
| Speech recognition | Web Speech API `SpeechRecognition` (`ja-JP`) — Chrome, Edge, Safari |
| Handwriting | Google Input Tools handwriting engine (stroke-based, hiragana/katakana/kanji) |

> **Why SQLite instead of Supabase/PostgreSQL?** It runs with zero setup. All SQL lives in
> `server/db.ts`, `server/progress.ts`, `server/tasks.ts`, `server/tests.ts` and `server/routes.ts`
> using standard SQL, so moving to PostgreSQL/Supabase means swapping the driver and adjusting
> `INSERT OR IGNORE` → `ON CONFLICT DO NOTHING`. Auth is self-contained in `server/auth.ts`.

## Project structure

```
shared/            Code used by both server and client
  vocab.ts         Vocabulary database: 15 categories, JLPT N5–N1, 450 entries (incl. 142 kana)
  japanese.ts      Normalisation + answer checking (kana, kanji, romaji, English, pronunciation)
  types.ts         API types, task definitions, scoring table
  selftest.ts      `npm test`
server/
  index.ts         Express app, security headers, CSRF origin check, Vite/static serving
  env.ts           Configuration (.env loader)
  db.ts            Schema
  auth.ts          Passwords, sessions, rate limiting
  questions.ts     Server-side question generation and grading
  handwriting.ts   Handwriting recognition provider
  progress.ts      Points ledger, streaks, stats
  tasks.ts         Daily task runs
  tests.ts         Tests (level, lesson, quiz, placement), timer enforcement, results
  routes.ts        REST API
src/
  pages/           Welcome, Auth, Onboarding, Dashboard, Speak, Write, Learn, Spell, Tasks,
                   Tests, TestTake, Progress, Profile
  components/      UI kit, layout, KanaInput, QuestionView, Feedback, HandwritingCanvas, …
  lib/             API client, auth context, speech, practice-session hook, theme
```

## Sections

- **Speak Japanese** — *Say it* (microphone + speech recognition, scored by similarity to the word),
  *Type it* (English → Japanese / Japanese → English) and *Listen* (hear and type). Difficulty and
  category filters, replayable pronunciation, score/correct/incorrect/accuracy.
- **Write Japanese** — one canvas box per character; finger, mouse or stylus (pointer events). Undo,
  Clear, Submit. Each box is sent as stroke data to the recogniser, plus the whole word as a cross-check.
  Shows recognised characters, the correct answer, per-character accuracy, missing/incorrect characters
  and a score out of 20. Unreadable characters trigger "please rewrite" instead of a wrong mark.
- **Learn Japanese** — 15 categories × JLPT level. Cards show Japanese / romaji / English with toggles,
  pronunciation, auto-play, previous/next, mark learned/difficult. Finishing a lesson offers
  "Would you like to take a quick test?" (Take Test / Skip for Now).
- **Spell Japanese** — English → Japanese, Japanese → Romaji, Romaji → Japanese, Missing Character,
  Multiple Choice, Fill in the Blanks (plus Mixed).
- **Tasks** — five daily tasks with a pre-start brief (description, required score, questions, time,
  reward) and a results summary; daily target, remaining points, streak and history.
- **Tests** — 10/20/30/50 questions with 5/10/15/25-minute timers, auto-submit at zero, progress bar,
  question palette, autosave/resume. Results: score, accuracy, time, weak areas, previous-test comparison,
  full solutions, Retake.

No Japanese keyboard is needed: answer fields convert romaji to hiragana/katakana as you type
(switchable, and native IMEs work too).

## Scoring and anti-cheating

| Activity | Points |
|---|---:|
| Correct spelling answer | 10 |
| Correct vocabulary answer (lesson tests, quizzes, Speak "type it"/"listen") | 10 |
| Correct handwriting answer | up to 20 (proportional to correct characters) |
| Correct speaking (microphone) exercise | 20 |
| Complete a lesson (at least half new words) | 20 |
| Complete a daily task | 20 |
| Pass a level test | 50 bonus (once per level per day) |

- Questions are generated **on the server**; the answer never reaches the browser before you answer.
- Only the **first attempt** at a question scores; retries are practice.
- Every reward is a row in a ledger with `UNIQUE(user, source, ref)`, so nothing can be claimed twice.
- Task runs cap the number of questions; tests enforce their deadline server-side (answers after the
  deadline are ignored except autosaved ones).
- Re-doing a lesson you already finished earns no lesson points.
- Rate limits on login, registration, questions and answers.

Known limits: speech recognition runs in the browser, so the server trusts the transcript it receives;
the "Listen" question has to send the word to the browser for text-to-speech (base64-encoded, not shown).

## Levels

New users start at **N5**. During onboarding they can take a 12-question placement check (N5–N3) that
can start them higher. After 5 lessons at their level they're prompted to take the level test
("Start Test" / "Take Test Later"). Passing a 20+ question level test (70%) unlocks the next level.
The vocabulary is deepest at N5/N4; N2/N1 content is a starter set to extend in `shared/vocab.ts`.

## Configuration

See `.env.example`.

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3000` | |
| `SESSION_SECRET` | auto-generated in dev | **Required in production.** |
| `DATABASE_FILE` | `./data/leja.db` | |
| `HANDWRITING_PROVIDER` | `google-input-tools` | or `none` to disable |
| `HANDWRITING_ENDPOINT` | Google Input Tools URL | point at your own proxy if needed |

### Handwriting recognition

The default provider uses Google Input Tools' handwriting endpoint, which needs no key and recognises
online ink for Japanese. It is **not an officially supported public API** and may change or be
rate-limited. For production, implement the `HandwritingProvider` interface in `server/handwriting.ts`
against a service you have an agreement with (or a self-hosted model) — the rest of the app is unchanged.

### Speech

Text-to-speech and speech recognition use the browser's Web Speech API — no keys needed. Chrome and Edge
include Japanese voices; on other systems install a Japanese voice in the OS speech settings. Chrome's
speech recognition sends audio to Google's servers. To use a cloud TTS/STT provider instead, replace
`src/lib/speech.ts`.

## Adding vocabulary

Add lines to the relevant category in `shared/vocab.ts`:

```
kana[;alternative kana]|kanji (optional)|meaning[;alternative meanings]|N5
```

Romaji is generated automatically. Run `npm test` afterwards.
