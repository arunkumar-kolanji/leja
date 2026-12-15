/** Quick self-test for vocabulary integrity and answer checking: `npm test` */
import { WORDS, CATEGORIES, LEVELS, getWord } from './vocab';
import { checkEnglish, checkJapanese, checkRomaji, pronunciationScore, explainKanaMistake } from './japanese';

let failed = 0;
function expect(label: string, cond: boolean) {
  if (!cond) {
    failed++;
    console.error('  ✗', label);
  } else console.log('  ✓', label);
}

const w = (id: string) => {
  const x = getWord(id);
  if (!x) throw new Error(`missing word ${id}`);
  return x;
};

console.log('Vocabulary');
expect('every category has words', CATEGORIES.every((c) => WORDS.some((x) => x.cat === c.id)));
expect('every level has words', LEVELS.every((l) => WORDS.filter((x) => x.level === l).length >= 10));
expect('ids are unique', new Set(WORDS.map((x) => x.id)).size === WORDS.length);
expect('romaji generated', WORDS.every((x) => /^[a-z'\-]+$/.test(x.romaji)));
expect('こんにちは romaji is konnichiwa', w('greetings:こんにちは').romaji === 'konnichiwa');

console.log('Japanese answers');
const mizu = w('food:みず');
expect('みず accepted', checkJapanese('みず', mizu).correct);
expect('水 accepted', checkJapanese('水', mizu).correct);
expect('ミズ accepted with note', checkJapanese('ミズ', mizu).correct && !!checkJapanese('ミズ', mizu).note);
expect('みす rejected with dakuten hint', !checkJapanese('みす', mizu).correct && /dakuten/.test(checkJapanese('みす', mizu).explanation!));
expect('こーひー accepted for コーヒー', checkJapanese('こーひー', w('food:コーヒー')).correct);
expect('dangling n accepted (すみませn)', checkJapanese('すみませn', w('greetings:すみません')).correct);
expect('し accepted for 四',checkJapanese('し', w('numbers:よん')).correct);
expect('romaji answer explained', /romaji/i.test(explainKanaMistake('mizu', 'みず')));
expect('missing char explained', /missing/.test(explainKanaMistake('こんにち', 'こんにちは')));

console.log('English answers');
expect('Water accepted', checkEnglish('Water', mizu).correct);
expect('"the water" accepted', checkEnglish('the water', mizu).correct);
expect('Thank You accepted', checkEnglish('Thank You', w('greetings:ありがとう')).correct);
expect('typo tolerated', checkEnglish('elephnt', w('animals:ぞう')).correct);
expect('wrong rejected', !checkEnglish('fire', mizu).correct);
expect('"eat" accepted for to eat', checkEnglish('eat', w('verbs:たべる')).correct);

console.log('Romaji answers');
expect('mizu', checkRomaji('mizu', mizu).correct);
expect('arigatō / arigato / arigatou', ['arigatō', 'arigato', 'arigatou'].every((a) => checkRomaji(a, w('greetings:ありがとう')).correct));
expect('konnichiwa', checkRomaji('konnichiwa', w('greetings:こんにちは')).correct);
expect('kōhī', checkRomaji('kōhī', w('food:コーヒー')).correct);
expect('wo / o for を', checkRomaji('wo', w('hiragana:を')).correct && checkRomaji('o', w('hiragana:を')).correct);
expect('wrong romaji rejected', !checkRomaji('mazu', mizu).correct);

console.log('Pronunciation');
expect('exact transcript', pronunciationScore(['水'], mizu).score === 1);
expect('katakana transcript', pronunciationScore(['ミズ'], mizu).score === 1);
expect('polite sentence containing word', pronunciationScore(['ありがとうございます'], w('greetings:ありがとう')).score >= 0.9);
expect('unrelated transcript low', pronunciationScore(['さくら'], mizu).score < 0.5);

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
