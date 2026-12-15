import crypto from 'node:crypto';
import { db, type Row } from './db';
import {
  WORDS, CATEGORIES, getWord, wordsUpTo, levelIndex, LEVELS,
  type Word, type CategoryId, type Level,
} from '../shared/vocab';
import {
  checkEnglish, checkJapanese, checkRomaji, normalizeJa, kataToHira, hasKatakana, type CheckResult,
} from '../shared/japanese';
import type { Difficulty, Mode, PublicQuestion, Solution, User } from '../shared/types';

export interface PrivateData {
  wordId: string;
  mode: Mode;
  expected: string;
  hidden?: number[];
  options?: string[];
}

export function newId(): string {
  return crypto.randomBytes(12).toString('base64url');
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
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
    case 'romaji2ja':
    case 'ja2romaji':
      return true;
    default:
      return true;
  }
}

/** Weighted random selection that favours difficult / unpractised words and avoids recent repeats. */
export function pickWords(
  user: User,
  opts: { count: number; mode: Mode; difficulty: Difficulty; categories?: CategoryId[]; activity?: string; pool?: Word[] },
): Word[] {
  let pool = (opts.pool ?? wordsUpTo(user.unlockedLevel, opts.categories)).filter((w) => modeFits(w, opts.mode));
  const maxIdx = levelIndex(user.unlockedLevel);
  if (!opts.pool) {
    let narrowed = pool;
    if (opts.difficulty === 'beginner') narrowed = pool.filter((w) => w.level === 'N5' && len(w.kana) <= 5);
    if (opts.difficulty === 'advanced')
      narrowed = pool.filter((w) => levelIndex(w.level) >= Math.max(0, maxIdx - 1) || (w.kanji && len(w.kana) >= 3));
    if (narrowed.length >= Math.min(8, opts.count)) pool = narrowed;
  }
  if (!pool.length) return [];

  const progress = new Map(
    (db.prepare('SELECT word_id, status, correct, incorrect FROM word_progress WHERE user_id = ?').all(user.id) as Row[]).map((r) => [
      r.word_id,
      r,
    ]),
  );
  const recent = new Set(
    opts.activity
      ? (db
          .prepare('SELECT word_id FROM questions WHERE user_id = ? AND activity = ? ORDER BY created_at DESC LIMIT 8')
          .all(user.id, opts.activity) as Row[]).map((r) => r.word_id)
      : [],
  );

  const weighted = pool.map((w) => {
    const p = progress.get(w.id);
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
  while (chosen.length < opts.count) chosen.push(pool[crypto.randomInt(pool.length)]);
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
      const { c, i } = candidates[crypto.randomInt(candidates.length)];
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
        // The kana is needed for in-browser text-to-speech; it is base64-encoded so it is not visible on screen.
        pub: { ...base, kana: Buffer.from(w.kana).toString('base64'), en: difficulty === 'beginner' ? w.meanings[0] : undefined, instruction: 'Listen, then type the word you heard in kana.' },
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

/** Grade a typed / chosen answer. ("say" and "write" are graded elsewhere.) */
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

export function loadQuestion(userId: number, id: string): { row: Row; word: Word; priv: PrivateData; pub: PublicQuestion } | null {
  const row = db.prepare('SELECT * FROM questions WHERE id = ? AND user_id = ?').get(id, userId) as Row | undefined;
  if (!row) return null;
  const priv = JSON.parse(row.private) as PrivateData;
  const word = getWord(priv.wordId);
  if (!word) return null;
  return { row, word, priv, pub: JSON.parse(row.public) };
}

export const MODES_BY_ACTIVITY: Record<string, Mode[]> = {
  speak: ['en2ja', 'ja2en', 'say', 'listen'],
  spell: ['en2ja', 'ja2romaji', 'romaji2ja', 'missing', 'mc', 'blanks'],
  write: ['write'],
};

export function isValidCategory(c: string): c is CategoryId {
  return CATEGORIES.some((x) => x.id === c);
}

export function isValidLevel(l: string): l is Level {
  return (LEVELS as readonly string[]).includes(l);
}
