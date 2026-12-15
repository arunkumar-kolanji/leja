/**
 * Validation: Japanese answer checking (kana, kanji, romaji, English, pronunciation)
 * and form validation for the demo login / registration pages.
 */
import { toRomaji, isRomaji } from 'wanakana';
import type { Word } from '../data/vocabulary';

const KATA_START = 0x30a1; // ァ
const KATA_END = 0x30f6; // ヶ

/** Katakana → hiragana, keeping the long-vowel mark ー intact. */
export function kataToHira(s: string): string {
  let out = '';
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    out += c >= KATA_START && c <= KATA_END ? String.fromCodePoint(c - 0x60) : ch;
  }
  return out;
}

export function hasKatakana(s: string): boolean {
  return /[ァ-ヶ]/.test(s);
}

export function isJapaneseText(s: string): boolean {
  return /[぀-ヿ一-龯㐀-䶿々]/.test(s);
}

/** Strip whitespace, punctuation and width differences so 「みず。」 equals "みず". */
export function normalizeJa(s: string): string {
  return s
    .normalize('NFKC')
    .replace(/[\s　]/g, '')
    .replace(/[。、．，,.!！?？「」『』・〜~…:：;；"'()（）]/g, '')
    // A dangling "n" left by romaji typing (すみませn) is ん / ン.
    .replace(/([ぁ-ゖ])n{1,2}$/i, '$1ん')
    .replace(/([ァ-ヺ])n{1,2}$/i, '$1ン')
    .trim();
}

/** Normalize romaji so common spelling variants compare equal (ō/ou/oo, kunrei vs hepburn, etc.). */
export function normalizeRomaji(s: string): string {
  let r = s
    .normalize('NFKD') // splits ō into o + combining macron, handled below
    .toLowerCase();
  r = r
    .replace(/a[̄̂]/g, 'aa')
    .replace(/i[̄̂]/g, 'ii')
    .replace(/u[̄̂]/g, 'uu')
    .replace(/e[̄̂]/g, 'ee')
    .replace(/o[̄̂]/g, 'ou')
    .replace(/[^a-z]/g, '');
  r = r
    .replace(/sy/g, 'sh').replace(/ty/g, 'ch').replace(/zy/g, 'j').replace(/jy/g, 'j')
    .replace(/si/g, 'shi')
    .replace(/ti/g, 'chi').replace(/tu/g, 'tsu')
    .replace(/hu/g, 'fu').replace(/zi/g, 'ji').replace(/di/g, 'ji')
    .replace(/nn/g, 'n')
    .replace(/m(?=[bpm])/g, 'n');
  // collapse long vowels
  r = r.replace(/ou/g, 'o').replace(/oo/g, 'o').replace(/uu/g, 'u').replace(/aa/g, 'a').replace(/ii/g, 'i').replace(/ee/g, 'e');
  return r;
}

export function normalizeEnglish(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKC')
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9' ]/g, ' ')
    .replace(/\b(the|a|an)\b/g, ' ')
    .replace(/^\s*to\s+/, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshtein(a: string, b: string): number {
  const A = [...a];
  const B = [...b];
  const dp = Array.from({ length: A.length + 1 }, (_, i) => [i, ...Array(B.length).fill(0)]);
  for (let j = 1; j <= B.length; j++) dp[0][j] = j;
  for (let i = 1; i <= A.length; i++)
    for (let j = 1; j <= B.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1));
  return dp[A.length][B.length];
}

/** Similarity in [0,1]. */
export function similarity(a: string, b: string): number {
  const max = Math.max([...a].length, [...b].length);
  if (max === 0) return 1;
  return 1 - levenshtein(a, b) / max;
}

/** Every Japanese spelling we accept for a word. */
export function acceptedJapanese(w: Word): string[] {
  const forms = [w.kana, ...w.altKana];
  if (w.kanji) forms.push(w.kanji);
  return forms.map(normalizeJa);
}

export interface CheckResult {
  correct: boolean;
  /** Human-friendly explanation of what went wrong (or a note on an accepted variant). */
  explanation?: string;
  /** Accepted, but with a note (e.g. written in hiragana instead of katakana). */
  note?: string;
}

const DAKUTEN_PAIRS: Record<string, string> = {};
'かがきぎくぐけげこごさざしじすずせぜそぞただちぢつづてでとどはばひびふぶへべほぼ'
  .match(/../g)!
  .forEach((p) => (DAKUTEN_PAIRS[p[0]] = p[1]));
const HANDAKUTEN: Record<string, string> = { は: 'ぱ', ひ: 'ぴ', ふ: 'ぷ', へ: 'ぺ', ほ: 'ぽ' };
const SMALL: Record<string, string> = { や: 'ゃ', ゆ: 'ゅ', よ: 'ょ', つ: 'っ', あ: 'ぁ', い: 'ぃ', う: 'ぅ', え: 'ぇ', お: 'ぉ' };

function stripDakuten(ch: string): string {
  for (const [base, voiced] of Object.entries(DAKUTEN_PAIRS)) if (voiced === ch) return base;
  for (const [base, p] of Object.entries(HANDAKUTEN)) if (p === ch) return base;
  return ch;
}

/** Explain the difference between a learner's kana answer and the expected kana. */
export function explainKanaMistake(answer: string, expected: string): string {
  const a = kataToHira(normalizeJa(answer));
  const e = kataToHira(normalizeJa(expected));
  if (!a) return 'No answer was given.';
  if (isRomaji(answer.replace(/\s/g, ''))) {
    return `You typed romaji. Try writing it in Japanese characters (turn on "Romaji → Kana" typing to convert as you type).`;
  }
  const hints: string[] = [];
  const A = [...a];
  const E = [...e];
  const len = Math.max(A.length, E.length);
  for (let i = 0; i < len; i++) {
    const x = A[i];
    const y = E[i];
    if (x === y) continue;
    if (x === undefined) {
      hints.push(`You are missing 「${E.slice(i).join('')}」 at the end.`);
      break;
    }
    if (y === undefined) {
      hints.push(`There are extra characters 「${A.slice(i).join('')}」 at the end.`);
      break;
    }
    if (stripDakuten(x) === stripDakuten(y)) {
      hints.push(`「${x}」 should be 「${y}」 — check the dakuten (゛) / handakuten (゜) marks.`);
    } else if (SMALL[x] === y || SMALL[y] === x) {
      hints.push(`「${x}」 should be 「${y}」 — watch the small/large kana size.`);
    } else if (A[i + 1] === y && A.length > E.length) {
      hints.push(`Remove the extra 「${x}」 before 「${y}」.`);
      A.splice(i, 1);
      i--;
      continue;
    } else if (E[i + 1] === x && E.length > A.length) {
      hints.push(`You missed 「${y}」 (it comes before 「${x}」).`);
      A.splice(i, 0, y);
      continue;
    } else {
      hints.push(`Character ${i + 1}: you wrote 「${x}」 but it should be 「${y}」 (${toRomaji(y)}).`);
    }
    if (hints.length >= 3) break;
  }
  if (!hints.length) return 'Almost! Compare your answer with the correct spelling.';
  return hints.join(' ');
}

export function checkJapanese(answer: string, w: Word): CheckResult {
  const a = normalizeJa(answer);
  if (!a) return { correct: false, explanation: 'Please type an answer.' };
  const accepted = acceptedJapanese(w);
  if (accepted.includes(a)) return { correct: true };
  // Same word, different script (e.g. こーひー for コーヒー, or カタカナ for a hiragana word)
  const hiraA = kataToHira(a);
  const scriptMatch = accepted.find((f) => kataToHira(f) === hiraA);
  if (scriptMatch) {
    return {
      correct: true,
      note: hasKatakana(w.kana)
        ? `Accepted! This word is normally written in katakana: ${w.kana}`
        : `Accepted! This word is normally written in hiragana: ${w.kana}`,
    };
  }
  return { correct: false, explanation: explainKanaMistake(answer, w.kana) };
}

export function checkEnglish(answer: string, w: Word): CheckResult {
  const a = normalizeEnglish(answer);
  if (!a) return { correct: false, explanation: 'Please type an answer.' };
  const options = w.meanings.map(normalizeEnglish);
  if (options.includes(a)) return { correct: true };
  // Tolerate a single typo in longer words
  const close = options.find((o) => o.length >= 5 && levenshtein(o, a) <= 1);
  if (close) return { correct: true, note: `Accepted — watch the spelling: "${w.meanings[options.indexOf(close)]}"` };
  if (isJapaneseText(answer)) return { correct: false, explanation: 'This question asks for the English meaning.' };
  return { correct: false, explanation: `"${answer.trim()}" is not a meaning of ${w.kanji ?? w.kana}. It means "${w.meanings[0]}".` };
}

export function checkRomaji(answer: string, w: Word): CheckResult {
  if (!answer.trim()) return { correct: false, explanation: 'Please type an answer.' };
  if (isJapaneseText(answer)) return { correct: false, explanation: 'Type the reading using Latin letters (romaji), e.g. "mizu".' };
  const a = normalizeRomaji(answer);
  const forms = [w.romaji, ...[w.kana, ...w.altKana].map((k) => toRomaji(k))].map(normalizeRomaji);
  if (forms.includes(a) || (w.kind === 'kana' && normalizeRomaji(w.romaji) === a)) return { correct: true };
  if (w.kana === 'を' && a === 'o') return { correct: true, note: 'を is pronounced "o" but romanized "wo".' };
  const best = forms.reduce((b, f) => (similarity(f, a) > similarity(b, a) ? f : b), forms[0]);
  return {
    correct: false,
    explanation: similarity(best, a) > 0.6
      ? `Close! The reading is "${w.romaji}". Check vowel lengths and double consonants.`
      : `The reading of ${w.kana} is "${w.romaji}".`,
  };
}

/** Compare speech-recognition transcripts with a word. Returns the best similarity in [0,1]. */
export function pronunciationScore(transcripts: string[], w: Word): { score: number; heard: string } {
  const targets = new Set<string>();
  for (const f of [w.kana, ...w.altKana, ...(w.kanji ? [w.kanji] : [])]) targets.add(kataToHira(normalizeJa(f)));
  let best = { score: 0, heard: transcripts[0] ?? '' };
  for (const raw of transcripts) {
    const t = kataToHira(normalizeJa(raw));
    if (!t) continue;
    for (const target of targets) {
      // Allow the recognizer to add polite endings or particles around a short word.
      const contains = t.includes(target) ? Math.max(0.9, similarity(t, target)) : 0;
      const s = Math.max(similarity(t, target), contains);
      if (s > best.score) best = { score: s, heard: raw };
    }
    // A romaji transcript (rare) — compare readings.
    if (isRomaji(raw)) {
      const s = similarity(normalizeRomaji(raw), normalizeRomaji(w.romaji));
      if (s > best.score) best = { score: s, heard: raw };
    }
  }
  return best;
}

// ---------- form validation (demo authentication) ----------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Returns an error message, or '' when valid. */
export function validateEmail(email: string): string {
  const e = email.trim();
  if (!e) return 'Email is required.';
  if (e.length > 254 || !EMAIL_RE.test(e)) return 'Please enter a valid email address (e.g. name@example.com).';
  return '';
}

export function validateName(name: string): string {
  const n = name.trim();
  if (!n) return 'Name is required.';
  if (n.length > 60) return 'Name must be at most 60 characters.';
  return '';
}

export const PASSWORD_RULES = [
  { test: (p: string) => p.length >= 6, label: 'At least 6 characters' },
  { test: (p: string) => /[A-Za-z]/.test(p), label: 'At least one letter' },
  { test: (p: string) => /\d/.test(p), label: 'At least one number' },
];

export function validatePassword(password: string): string {
  if (!password) return 'Password is required.';
  if (password.length > 100) return 'Password must be at most 100 characters.';
  const failed = PASSWORD_RULES.find((r) => !r.test(password));
  return failed ? `Password needs: ${failed.label.toLowerCase()}.` : '';
}
