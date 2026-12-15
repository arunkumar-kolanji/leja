// Kana <-> Romaji conversion utilities (Hepburn style, "ou" for long o as in "Arigatou").
// Shared by the client (romaji typing helper, display) and the server (grading).

const H2R: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', ゐ: 'wi', ゑ: 'we', を: 'wo', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ゔ: 'vu',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o', ゃ: 'ya', ゅ: 'yu', ょ: 'yo', ゎ: 'wa',
};

const YOON: Record<string, string> = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo', しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho', にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo', みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo', ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo', びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo', ぢゃ: 'ja', ぢゅ: 'ju', ぢょ: 'jo',
  しぇ: 'she', ちぇ: 'che', じぇ: 'je', てぃ: 'ti', でぃ: 'di', とぅ: 'tu',
  ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo', うぃ: 'wi', うぇ: 'we', うぉ: 'wo',
  ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo', でゅ: 'dyu',
};

export const isHiragana = (c: string) => c >= 'ぁ' && c <= 'ゖ';
export const isKatakana = (c: string) => (c >= 'ァ' && c <= 'ヶ') || c === 'ー';
export const isKana = (c: string) => isHiragana(c) || isKatakana(c);
export const isKanji = (c: string) => /[一-龯㐀-䶿々]/.test(c);
export const isJapanese = (c: string) => isKana(c) || isKanji(c) || c === 'ー';
export const hasJapanese = (s: string) => Array.from(s).some(isJapanese);

/** Katakana -> Hiragana (ー is kept as-is). */
export function toHiragana(s: string): string {
  return Array.from(s)
    .map((c) => (c >= 'ァ' && c <= 'ヶ' ? String.fromCharCode(c.charCodeAt(0) - 0x60) : c))
    .join('');
}

/** Hiragana -> Katakana. */
export function toKatakana(s: string): string {
  return Array.from(s)
    .map((c) => (c >= 'ぁ' && c <= 'ゖ' ? String.fromCharCode(c.charCodeAt(0) + 0x60) : c))
    .join('');
}

/** Kana (hiragana or katakana) -> romaji. Kanji are passed through unchanged. */
export function kanaToRomaji(input: string): string {
  const s = toHiragana(input);
  let out = '';
  let i = 0;
  while (i < s.length) {
    const two = s.slice(i, i + 2);
    const c = s[i];
    if (c === 'っ') {
      // Sokuon: double the next consonant
      const next = YOON[s.slice(i + 1, i + 3)] ?? H2R[s[i + 1]] ?? '';
      out += next.startsWith('ch') ? 't' : next.charAt(0);
      i += 1;
      continue;
    }
    if (c === 'ー') {
      const m = out.match(/[aeiou]$/);
      out += m ? m[0] : '';
      i += 1;
      continue;
    }
    if (YOON[two]) {
      out += YOON[two];
      i += 2;
      continue;
    }
    if (c === 'ん') {
      const next = H2R[s[i + 1]] ?? '';
      out += /^[aeiouy]/.test(next) ? "n'" : 'n';
      i += 1;
      continue;
    }
    out += H2R[c] ?? c;
    i += 1;
  }
  return out;
}

// ---------- Romaji -> Kana ----------

const R2H: Record<string, string> = {};
for (const [k, v] of Object.entries(H2R)) if (!/[ぁぃぅぇぉゃゅょゎゐゑ]/.test(k) && !R2H[v]) R2H[v] = k;
for (const [k, v] of Object.entries(YOON)) if (!R2H[v]) R2H[v] = k;
Object.assign(R2H, {
  si: 'し', ti: 'ち', tu: 'つ', hu: 'ふ', zi: 'じ', di: 'ぢ', du: 'づ', wo: 'を',
  sya: 'しゃ', syu: 'しゅ', syo: 'しょ', tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ',
  cya: 'ちゃ', cyu: 'ちゅ', cyo: 'ちょ', zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ',
  jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ', dya: 'ぢゃ', dyo: 'ぢょ',
  xa: 'ぁ', xi: 'ぃ', xu: 'ぅ', xe: 'ぇ', xo: 'ぉ', xya: 'ゃ', xyu: 'ゅ', xyo: 'ょ', xtu: 'っ', xtsu: 'っ',
  la: 'ぁ', li: 'ぃ', lu: 'ぅ', le: 'ぇ', lo: 'ぉ', lya: 'ゃ', lyu: 'ゅ', lyo: 'ょ', ltu: 'っ',
  'n\'': 'ん', nn: 'ん', '-': 'ー',
});
R2H['ji'] = 'じ';
R2H['fu'] = 'ふ';
R2H['vu'] = 'ゔ';

const VOWELS = 'aeiou';

/**
 * Convert romaji to hiragana. When `partial` is true a trailing incomplete
 * sequence (e.g. "k" or a lone "n") is left as romaji so it can be completed
 * while typing.
 */
export function romajiToKana(input: string, partial = false): string {
  const s = input.toLowerCase();
  let out = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    // Double consonant -> っ
    if (c === s[i + 1] && /[bcdfghjklmpqrstvwxyz]/.test(c) && c !== 'n') {
      out += 'っ';
      i += 1;
      continue;
    }
    if (c === 't' && s[i + 1] === 'c' && s[i + 2] === 'h') {
      out += 'っ';
      i += 1;
      continue;
    }
    if (c === 'n') {
      const next = s[i + 1];
      if (next === undefined) {
        if (partial) out += 'n';
        else out += 'ん';
        i += 1;
        continue;
      }
      if (next === 'n') {
        out += 'ん';
        i += 2;
        continue;
      }
      if (next === "'") {
        out += 'ん';
        i += 2;
        continue;
      }
      if (!VOWELS.includes(next) && next !== 'y') {
        out += 'ん';
        i += 1;
        continue;
      }
    }
    let matched = false;
    for (const len of [4, 3, 2, 1]) {
      const chunk = s.slice(i, i + len);
      if (chunk.length === len && R2H[chunk]) {
        out += R2H[chunk];
        i += len;
        matched = true;
        break;
      }
    }
    if (!matched) {
      out += c;
      i += 1;
    }
  }
  return out;
}

/** Normalise romaji typed by a learner: lowercase, macrons, punctuation. */
export function normalizeRomaji(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFC')
    .replace(/[āâ]/g, 'aa')
    .replace(/[īî]/g, 'ii')
    .replace(/[ūû]/g, 'uu')
    .replace(/[ēê]/g, 'ee')
    .replace(/[ōô]/g, 'ou')
    .replace(/[\s\-_.,!?]/g, '')
    .trim();
}

/** A "loose" phonetic key that ignores long-vowel spelling differences (ou/oo/o, ei/ee). */
export function looseKanaKey(kana: string): string {
  return toHiragana(kana)
    .replace(/ー/g, '')
    .replace(/(?<=[おこそとのほもよろごぞどぼぽょ])[うお]/g, '')
    .replace(/(?<=[うくすつぬふむゆるぐずづぶぷゅ])う/g, '')
    .replace(/(?<=[えけせてねへめれげぜでべぺ])[いえ]/g, '')
    .replace(/(?<=[あかさたなはまやらわがざだばぱゃ])あ/g, '')
    .replace(/(?<=[いきしちにひみりぎじぢびぴ])い/g, '');
}

export function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
