/**
 * Question generation and grading for Speak, Spell and Write (and the building blocks
 * reused by tests). Runs entirely in the browser against the local vocabulary dataset.
 */
import { WORDS, CATEGORIES, getWord, wordsUpTo, levelIndex, type Word, type CategoryId } from '../data/vocabulary';
import {
  checkEnglish, checkJapanese, checkRomaji, normalizeJa, kataToHira, hasKatakana, pronunciationScore, type CheckResult,
} from './validation';
import {
  POINTS, type Activity, type AnswerResult, type Difficulty, type HandwritingCell, type HandwritingResult, type Mode,
  type PublicQuestion, type Solution,
} from '../types';
import { localDate, mutate, newId, view, type PrivateData, type QuestionRecord, type UserData, type UserRecord } from './storage';
import { award, recordWordResult, totalsOf, touchActivity } from './scoring';
import { assertRunAcceptsQuestion, refreshPracticeRun } from './taskEngine';
import { recognizeHandwriting, type Stroke } from './handwriting';
import { AppError } from './errors';

export function randInt(n: number): number {
  return Math.floor(Math.random() * n);
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const len = (s: string) => [...s].length;

export function modeFits(w: Word, mode: Mode): boolean {
  const n = len(w.kana);
  switch (mode) {
    case 'missing':
      return w.kind === 'word' && n >= 2;
    case 'blanks':
      return w.kind === 'word' && n >= 3;
    case 'write':
      return n <= 6;
    default:
      return true;
  }
}

/** Max points for a first-attempt correct answer in a given mode. */
export function maxScoreFor(mode: Mode): number {
  return mode === 'write' || mode === 'say' ? 20 : 10;
}

/** Weighted random selection that favours difficult / unpractised words and avoids recent repeats. */
export function pickWords(
  d: UserData,
  u: UserRecord,
  opts: { count: number; mode: Mode; difficulty: Difficulty; categories?: CategoryId[]; activity?: string; pool?: Word[] },
): Word[] {
  let pool = (opts.pool ?? wordsUpTo(u.unlockedLevel, opts.categories)).filter((w) => modeFits(w, opts.mode));
  const maxIdx = levelIndex(u.unlockedLevel);
  if (!opts.pool) {
    let narrowed = pool;
    if (opts.difficulty === 'beginner') narrowed = pool.filter((w) => w.level === 'N5' && len(w.kana) <= 5);
    if (opts.difficulty === 'advanced')
      narrowed = pool.filter((w) => levelIndex(w.level) >= Math.max(0, maxIdx - 1) || (w.kanji && len(w.kana) >= 3));
    if (narrowed.length >= Math.min(8, opts.count)) pool = narrowed;
  }
  if (!pool.length) return [];

  const recent = new Set(
    opts.activity
      ? d.questions
          .filter((q) => q.activity === opts.activity)
          .slice(-8)
          .map((q) => q.wordId)
      : [],
  );

  const weighted = pool.map((w) => {
    const p = d.wordProgress[w.id];
    let weight = 1;
    if (p) {
      weight += p.incorrect * 1.5 - Math.min(p.correct, 6) * 0.12;
      if (p.status === 'difficult') weight += 2;
    } else weight += 0.4;
    if (recent.has(w.id) && pool.length > 10) weight *= 0.1;
    return { w, weight: Math.max(0.05, weight) };
  });

  const chosen: Word[] = [];
  const bag = [...weighted];
  while (chosen.length < opts.count && bag.length) {
    const total = bag.reduce((s, x) => s + x.weight, 0);
    let r = Math.random() * total;
    let i = 0;
    for (; i < bag.length - 1; i++) {
      r -= bag[i].weight;
      if (r <= 0) break;
    }
    chosen.push(bag[i].w);
    bag.splice(i, 1);
  }
  // Small pools: allow repeats so a session can still reach its length.
  while (chosen.length < opts.count) chosen.push(pool[randInt(pool.length)]);
  return chosen;
}

const HIRA_SET = [...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゃゅょっ'];
const KATA_SET = HIRA_SET.map((c) => String.fromCodePoint(c.codePointAt(0)! + 0x60));

function distractorChars(correct: string): string[] {
  const set = hasKatakana(correct) ? KATA_SET : HIRA_SET;
  return shuffle(set.filter((c) => c !== correct)).slice(0, 3);
}

function meaningDistractors(w: Word): string[] {
  const same = WORDS.filter((x) => x.cat === w.cat && x.id !== w.id && x.kind === w.kind);
  const others = WORDS.filter((x) => x.kind === w.kind && x.cat !== w.cat);
  const seen = new Set(w.meanings.map((m) => m.toLowerCase()));
  const out: string[] = [];
  for (const x of [...shuffle(same), ...shuffle(others)]) {
    const m = x.meanings[0];
    if (seen.has(m.toLowerCase())) continue;
    seen.add(m.toLowerCase());
    out.push(m);
    if (out.length === 3) break;
  }
  return out;
}

function scriptOf(s: string): 'hiragana' | 'katakana' | 'kanji' {
  if (/[一-龯々]/.test(s)) return 'kanji';
  return hasKatakana(s) ? 'katakana' : 'hiragana';
}

function promptName(w: Word): string {
  return w.kind === 'kana' ? `the sound "${w.romaji}"` : `"${w.meanings[0]}"`;
}

/** Encode text so it isn't readable on screen (used for the hidden audio of "listen" questions). */
function toBase64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

export function buildQuestion(
  w: Word,
  mode: Mode,
  difficulty: Difficulty,
  showRomaji = true,
): { pub: Omit<PublicQuestion, 'id'>; priv: PrivateData } {
  const base = { mode, category: w.cat, level: w.level, kind: w.kind } as const;
  const jaShown = difficulty === 'beginner' ? w.kana : w.kanji ?? w.kana;
  const kanaHint = difficulty !== 'advanced' && jaShown !== w.kana ? w.kana : undefined;
  const romajiHint = difficulty === 'beginner' && showRomaji ? w.romaji : undefined;
  const scriptName = w.kind === 'kana' ? (w.cat === 'katakana' ? 'katakana' : 'hiragana') : 'Japanese';

  switch (mode) {
    case 'en2ja':
      return {
        pub: { ...base, en: w.kind === 'kana' ? w.romaji : w.meanings[0], instruction: w.kind === 'kana' ? `Type the ${scriptName} for ${promptName(w)}.` : `Type the Japanese word for ${promptName(w)}.` },
        priv: { wordId: w.id, mode, expected: w.kana },
      };
    case 'ja2en':
      return {
        pub: { ...base, ja: jaShown, kana: kanaHint, romaji: romajiHint, instruction: w.kind === 'kana' ? 'Type the romaji sound of this character.' : 'What is the English meaning?' },
        priv: { wordId: w.id, mode, expected: w.meanings[0] },
      };
    case 'ja2romaji':
      return {
        pub: { ...base, ja: difficulty === 'advanced' ? w.kanji ?? w.kana : w.kana, en: difficulty === 'beginner' && w.kind === 'word' ? w.meanings[0] : undefined, instruction: 'Type the reading in romaji.' },
        priv: { wordId: w.id, mode, expected: w.romaji },
      };
    case 'romaji2ja':
      return {
        pub: { ...base, romaji: w.romaji, en: w.kind === 'word' && difficulty !== 'advanced' ? w.meanings[0] : undefined, instruction: `Write "${w.romaji}" in ${w.kind === 'kana' ? scriptName : 'Japanese (kana)'}.` },
        priv: { wordId: w.id, mode, expected: w.kana },
      };
    case 'mc': {
      const options = shuffle([w.meanings[0], ...meaningDistractors(w)]);
      return {
        pub: { ...base, ja: jaShown, kana: kanaHint, romaji: romajiHint, options, instruction: w.kind === 'kana' ? 'Which sound does this character make?' : 'Choose the correct English meaning.' },
        priv: { wordId: w.id, mode, expected: w.meanings[0], options },
      };
    }
    case 'missing': {
      const chars = [...w.kana];
      const candidates = chars.map((c, i) => ({ c, i })).filter(({ c }) => c !== 'ー');
      const { c, i } = candidates[randInt(candidates.length)];
      const masked = chars.map((x, j) => (j === i ? '＿' : x)).join('');
      const options = shuffle([c, ...distractorChars(c)]);
      return {
        pub: { ...base, masked, blanks: 1, en: w.meanings[0], romaji: showRomaji && difficulty !== 'advanced' ? w.romaji : undefined, options, instruction: 'Pick the missing character.' },
        priv: { wordId: w.id, mode, expected: c, hidden: [i], options },
      };
    }
    case 'blanks': {
      const chars = [...w.kana];
      const idx = chars.map((_, i) => i).filter((i) => chars[i] !== 'ー');
      const count = Math.max(1, Math.min(idx.length - 1, Math.round(chars.length * (difficulty === 'advanced' ? 0.6 : 0.4))));
      const hidden = shuffle(idx).slice(0, count).sort((a, b) => a - b);
      const masked = chars.map((x, j) => (hidden.includes(j) ? '＿' : x)).join('');
      return {
        pub: { ...base, masked, blanks: hidden.length, en: w.meanings[0], romaji: showRomaji && difficulty === 'beginner' ? w.romaji : undefined, instruction: `Fill in the ${hidden.length} missing character${hidden.length > 1 ? 's' : ''} in order.` },
        priv: { wordId: w.id, mode, expected: hidden.map((j) => chars[j]).join(''), hidden },
      };
    }
    case 'say':
      return {
        pub: { ...base, ja: w.kanji ?? w.kana, kana: w.kana, romaji: showRomaji ? w.romaji : undefined, en: w.meanings[0], instruction: 'Press the microphone and say this word in Japanese.' },
        priv: { wordId: w.id, mode, expected: w.kana },
      };
    case 'listen':
      return {
        // The kana is needed for text-to-speech; it is base64-encoded so it is not shown on screen.
        pub: { ...base, kana: toBase64(w.kana), en: difficulty === 'beginner' ? w.meanings[0] : undefined, instruction: 'Listen, then type the word you heard in kana.' },
        priv: { wordId: w.id, mode, expected: w.kana },
      };
    case 'write': {
      const target = difficulty === 'advanced' && w.kanji && len(w.kanji) <= 4 ? w.kanji : w.kana;
      return {
        pub: {
          ...base,
          en: w.kind === 'kana' ? w.romaji : w.meanings[0],
          romaji: difficulty === 'beginner' && showRomaji && w.kind === 'word' ? w.romaji : undefined,
          cells: len(target),
          script: scriptOf(target),
          instruction: w.kind === 'kana' ? `Write the ${scriptName} for the sound "${w.romaji}".` : `Write the Japanese for "${w.meanings[0]}" (${scriptOf(target)}).`,
        },
        priv: { wordId: w.id, mode, expected: target },
      };
    }
  }
}

export function solutionFor(w: Word, priv: PrivateData): Solution {
  return { ja: w.kanji ?? w.kana, kana: w.kana, kanji: w.kanji, romaji: w.romaji, en: w.meanings.join(', '), expected: priv.expected };
}

/** Grade a typed / chosen answer. ("say" and "write" are graded separately.) */
export function gradeAnswer(w: Word, priv: PrivateData, answer: string): CheckResult {
  switch (priv.mode) {
    case 'en2ja':
    case 'romaji2ja':
    case 'listen':
      return checkJapanese(answer, w);
    case 'ja2en':
      return checkEnglish(answer, w);
    case 'ja2romaji':
      return checkRomaji(answer, w);
    case 'mc':
      return answer === priv.expected
        ? { correct: true }
        : { correct: false, explanation: answer ? `"${answer}" is not right. ${w.kanji ?? w.kana} means "${w.meanings[0]}".` : 'No option was selected.' };
    case 'missing': {
      const ok = normalizeJa(answer) === priv.expected;
      return ok
        ? { correct: true }
        : { correct: false, explanation: answer ? `The missing character is 「${priv.expected}」, not 「${answer}」. The full word is ${w.kana}.` : 'No option was selected.' };
    }
    case 'blanks': {
      const a = normalizeJa(answer);
      if (a === priv.expected) return { correct: true };
      // Also accept the whole word typed out.
      const full = checkJapanese(answer, w);
      if (full.correct) return full;
      if (kataToHira(a) === kataToHira(priv.expected)) return { correct: true, note: `Accepted — note the script: ${priv.expected}` };
      return {
        correct: false,
        explanation: a
          ? `The missing characters are 「${priv.expected}」 (in order). You wrote 「${a}」. Full word: ${w.kana}.`
          : 'Please type the missing characters.',
      };
    }
    default:
      return { correct: false, explanation: 'This question type cannot be answered here.' };
  }
}

export const MODES_BY_ACTIVITY: Record<Activity, Mode[]> = {
  speak: ['en2ja', 'ja2en', 'say', 'listen'],
  spell: ['en2ja', 'ja2romaji', 'romaji2ja', 'missing', 'mc', 'blanks'],
  write: ['write'],
};

export function isValidCategory(c: string): c is CategoryId {
  return CATEGORIES.some((x) => x.id === c);
}

// ---------- practice sessions (Speak / Spell / Write) ----------

export interface QuestionRequest {
  activity: Activity;
  mode: Mode | 'mixed';
  difficulty: Difficulty;
  categories?: CategoryId[];
  taskRunId?: string | null;
}

/** Generate the next practice question. */
export function nextQuestion(req: QuestionRequest): PublicQuestion {
  return mutate((d, u) => {
    const allowed = MODES_BY_ACTIVITY[req.activity];
    if (!allowed) throw new AppError('Unknown activity.');
    let mode = req.mode;
    if (mode !== 'mixed' && !allowed.includes(mode)) throw new AppError('Invalid mode for this activity.');
    const taskRunId = req.taskRunId ?? null;
    if (taskRunId) {
      // Resuming a task (e.g. after a reload): hand back the unanswered question instead of a new one.
      const open = d.questions.find((q) => q.taskRunId === taskRunId && q.status === 'open');
      if (open) return open.pub;
      assertRunAcceptsQuestion(d, taskRunId, req.activity);
    }
    if (mode === 'mixed') {
      const mixable = allowed.filter((m) => m !== 'say' && m !== 'listen');
      mode = mixable[randInt(mixable.length)];
    }
    const cats = req.categories?.filter(isValidCategory);
    const [word] = pickWords(d, u, { count: 1, mode, difficulty: req.difficulty, categories: cats?.length ? cats : undefined, activity: req.activity });
    if (!word) throw new AppError('No words available for these settings. Try another category or difficulty.', 'not-found');
    const { pub, priv } = buildQuestion(word, mode, req.difficulty, u.settings.showRomaji);
    const question: PublicQuestion = { ...pub, id: newId() };
    d.questions.push({
      id: question.id,
      activity: req.activity,
      mode,
      wordId: word.id,
      pub: question,
      priv,
      taskRunId,
      status: 'open',
      attempts: 0,
      points: 0,
      score: 0,
      date: localDate(),
      createdAt: Date.now(),
    });
    return question;
  });
}

function findQuestion(d: UserData, id: string): { q: QuestionRecord; word: Word } {
  const q = d.questions.find((x) => x.id === id);
  const word = q && getWord(q.wordId);
  if (!q || !word) throw new AppError('This question has expired. Moving on to a new one.', 'not-found');
  return { q, word };
}

/** Record the outcome. Only the first attempt scores; retries are practice. */
function finishQuestion(d: UserData, q: QuestionRecord, correct: boolean, score: number) {
  const first = q.status === 'open';
  q.attempts++;
  let points = 0;
  if (first) {
    points = correct || score > 0 ? award(d, score, q.activity, q.id) : 0;
    q.status = correct ? 'correct' : 'wrong';
    q.score = score;
    q.points = points;
    d.practiceAnswered++;
    if (correct) d.practiceCorrect++;
    recordWordResult(d, q.wordId, correct);
    if (q.taskRunId) refreshPracticeRun(d, q.taskRunId);
  } else touchActivity(d);
  return { first, points };
}

/** Grade a typed / chosen answer, or a list of speech-recognition transcripts for "say" questions. */
export function answerQuestion(input: { questionId: string; answer?: string; transcripts?: string[] }): AnswerResult {
  return mutate((d) => {
    const { q, word } = findQuestion(d, input.questionId);
    if (q.attempts >= 10) throw new AppError('Too many attempts on this question — move on to the next one.');
    if (q.mode === 'write') throw new AppError('Handwriting answers are checked with the handwriting recogniser.');

    let correct: boolean;
    let explanation: string | undefined;
    let note: string | undefined;
    let pronunciation: AnswerResult['pronunciation'];
    const max = q.activity === 'speak' && q.mode !== 'say' ? POINTS.speakTyped : maxScoreFor(q.mode);

    if (q.mode === 'say') {
      const transcripts = (input.transcripts ?? []).filter((t) => typeof t === 'string' && t.trim()).slice(0, 10);
      if (!transcripts.length) throw new AppError("We didn't hear anything. Check your microphone and try again.");
      const result = pronunciationScore(transcripts, word);
      pronunciation = { score: Math.round(result.score * 100), heard: result.heard };
      correct = result.score >= 0.75;
      explanation = correct
        ? undefined
        : `We heard 「${result.heard}」. Listen to the model pronunciation and try saying 「${word.kana}」 (${word.romaji}) again, slowly and clearly.`;
    } else {
      const res = gradeAnswer(word, q.priv, (input.answer ?? '').slice(0, 200));
      correct = res.correct;
      explanation = res.explanation;
      note = res.note;
    }
    const { first, points } = finishQuestion(d, q, correct, correct ? max : 0);
    return { correct, firstAttempt: first, points, explanation, note, pronunciation, solution: solutionFor(word, q.priv), totals: totalsOf(d) };
  });
}

// Shapes the recogniser can't tell apart between hiragana and katakana.
const LOOKALIKE = new Set(['へ', 'べ', 'ぺ', 'り', 'か', 'も', 'せ', 'き']);
const NON_JAPANESE = /^[\x00-\x7f]+$/;

/** Send handwriting to the recogniser, then grade each character box. */
export async function submitHandwriting(input: { questionId: string; cells: Stroke[][]; cellWidth: number; cellHeight: number }): Promise<HandwritingResult> {
  const { q } = view((d) => findQuestion(d, input.questionId));
  if (q.mode !== 'write') throw new AppError('Handwriting question not found.', 'not-found');
  const target = [...q.priv.expected];
  const width = Math.min(4000, Math.max(50, input.cellWidth || 300));
  const height = Math.min(4000, Math.max(50, input.cellHeight || 300));
  const cells = input.cells;
  if (cells.length !== target.length) throw new AppError(`Expected ${target.length} character box(es).`);
  if (cells.every((c) => c.length === 0)) throw new AppError('The canvas is empty — write your answer first.');

  // One request per box, plus the whole word laid out left-to-right as a cross-check.
  const whole = cells.flatMap((strokes, i) => strokes.map(([xs, ys, ts]) => [xs.map((x) => x + i * width), ys, ts] as Stroke));
  const requests = cells.filter((strokes) => strokes.length > 0).map((strokes) => ({ strokes, width, height }));
  const results = await recognizeHandwriting([...requests, { strokes: whole, width: width * target.length, height }]);
  const wholeCandidates = (results[results.length - 1] ?? []).map(normalizeJa);
  let r = 0;
  const perCell = cells.map((strokes) => (strokes.length ? results[r++] ?? [] : null));

  const wholeMatch = wholeCandidates.slice(0, 5).includes(q.priv.expected);
  const cellResults: HandwritingCell[] = target.map((expected, i) => {
    const candidates = perCell[i];
    if (candidates === null) return { index: i, expected, recognized: null, candidates: [], status: 'missing' };
    const top = candidates.slice(0, 10);
    const jaTop = top.filter((c) => !NON_JAPANESE.test(c));
    const accepted =
      wholeMatch ||
      top.slice(0, 5).includes(expected) ||
      (LOOKALIKE.has(kataToHira(expected)) && top.slice(0, 5).some((c) => kataToHira(c) === kataToHira(expected)));
    if (accepted) return { index: i, expected, recognized: expected, candidates: top.slice(0, 5), status: 'correct' };
    if (!jaTop.length) return { index: i, expected, recognized: top[0] ?? null, candidates: top.slice(0, 5), status: 'uncertain' };
    return { index: i, expected, recognized: jaTop[0], candidates: top.slice(0, 5), status: 'incorrect' };
  });

  const correctCells = cellResults.filter((c) => c.status === 'correct').length;
  const uncertain = cellResults.filter((c) => c.status === 'uncertain').length;
  const wrong = cellResults.filter((c) => c.status === 'incorrect' || c.status === 'missing').length;
  const recognized = cellResults.map((c) => (c.status === 'correct' ? c.expected : c.recognized ?? '・')).join('');
  const accuracyPct = Math.round((correctCells / target.length) * 100);

  return mutate((d) => {
    const { q: live, word } = findQuestion(d, input.questionId);
    const solution = solutionFor(word, live.priv);
    // If the recogniser couldn't read a character, ask for a rewrite instead of marking it wrong.
    if (uncertain > 0 && wrong === 0) {
      touchActivity(d);
      return {
        status: 'uncertain',
        message: "We couldn't read some of your characters clearly. Please rewrite the highlighted box(es) a little larger and neater.",
        recognized, cells: cellResults, accuracy: accuracyPct, score: 0, maxScore: POINTS.write, points: 0, correct: false,
        firstAttempt: live.status === 'open', solution, totals: totalsOf(d),
      };
    }
    const correct = correctCells === target.length;
    const score = Math.round((POINTS.write * correctCells) / target.length);
    const { first, points } = finishQuestion(d, live, correct, score);
    const message = correct
      ? 'Beautiful handwriting! Every character was recognised.'
      : `${correctCells}/${target.length} characters recognised correctly. Check the highlighted characters, then try writing them again.`;
    return { status: 'graded', message, recognized, cells: cellResults, accuracy: accuracyPct, score, maxScore: POINTS.write, points, correct, firstAttempt: first, solution, totals: totalsOf(d) };
  });
}
