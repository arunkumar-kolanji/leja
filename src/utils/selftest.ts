/**
 * Self-test: `npm test`. Checks vocabulary integrity, answer checking, form validation and the
 * browser learning engines (run here in Node against the in-memory storage fallback).
 */
import { WORDS, CATEGORIES, LEVELS, getWord } from '../data/vocabulary';
import { checkEnglish, checkJapanese, checkRomaji, pronunciationScore, explainKanaMistake, validateEmail, validatePassword } from './validation';
import { DEMO_EMAIL, DEMO_PASSWORD, ensureDemoUser, getCurrentUser, login, logout, register, resetProgress } from './auth';
import { answerQuestion, nextQuestion } from './questionEngine';
import { completeLesson, getNextLesson, recordWordView } from './lessons';
import { getStats } from './scoring';
import { finishTaskRun, getTaskRun, startTask } from './taskEngine';
import { createTest, getTestSession, submitTest } from './testEngine';
import { loadUserData, view } from './storage';
import { getWord as wordById } from '../data/vocabulary';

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

console.log('Form validation');
expect('valid email', validateEmail('demo@leja.com') === '');
expect('invalid email', validateEmail('demo@leja') !== '' && validateEmail('') !== '');
expect('demo password meets rules', validatePassword(DEMO_PASSWORD) === '');
expect('weak passwords rejected', validatePassword('abc') !== '' && validatePassword('abcdefg') !== '' && validatePassword('123456') !== '');

async function engines() {
  console.log('Demo authentication');
  ensureDemoUser();
  let threw = false;
  try {
    await login(DEMO_EMAIL, 'wrong-pass1', true);
  } catch {
    threw = true;
  }
  expect('wrong password rejected', threw && getCurrentUser() === null);
  const demo = await login(DEMO_EMAIL.toUpperCase(), DEMO_PASSWORD, true);
  expect('demo login works (email case-insensitive)', demo.email === DEMO_EMAIL && getCurrentUser()?.id === demo.id);
  logout();
  expect('logout clears session', getCurrentUser() === null);
  const me = await register('Test User', 'test@example.com', 'abc123', false);
  expect('registration logs in, needs onboarding', getCurrentUser()?.id === me.id && !me.onboarded);
  threw = false;
  try {
    await register('Again', 'TEST@example.com', 'abc123', false);
  } catch {
    threw = true;
  }
  expect('duplicate email rejected', threw);

  console.log('Practice scoring');
  const q = nextQuestion({ activity: 'spell', mode: 'en2ja', difficulty: 'beginner' });
  const expected = view((d) => d.questions.find((x) => x.id === q.id)!.priv.expected);
  const r1 = answerQuestion({ questionId: q.id, answer: expected });
  expect('correct answer scores 10', r1.correct && r1.points === 10 && r1.totals.total === 10);
  const r2 = answerQuestion({ questionId: q.id, answer: expected });
  expect('retry scores nothing', r2.correct && !r2.firstAttempt && r2.points === 0 && r2.totals.total === 10);
  const q2 = nextQuestion({ activity: 'speak', mode: 'ja2en', difficulty: 'beginner' });
  const r3 = answerQuestion({ questionId: q2.id, answer: 'zzzz' });
  expect('wrong answer explained, no points', !r3.correct && !!r3.explanation && r3.points === 0);
  let st = getStats();
  expect('accuracy 50% after 1/2', st.accuracy === 50 && st.answered === 2 && st.streak === 1);

  console.log('Speaking');
  const sq = nextQuestion({ activity: 'speak', mode: 'say', difficulty: 'beginner' });
  const sw = wordById(view((d) => d.questions.find((x) => x.id === sq.id)!.wordId))!;
  const sr = answerQuestion({ questionId: sq.id, transcripts: [sw.kanji ?? sw.kana] });
  expect('matching transcript scores 20', sr.correct && sr.points === 20 && sr.pronunciation!.score === 100);

  console.log('Lessons and the Learn task');
  const learn = startTask('learn');
  const lesson = getNextLesson('greetings', 'N5', 10);
  let blocked = false;
  try {
    completeLesson(lesson.words.map((x) => x.id), learn.run.id);
  } catch {
    blocked = true;
  }
  expect('lesson needs every card viewed', blocked);
  lesson.words.forEach((x) => recordWordView(x.id));
  const sum = completeLesson(lesson.words.map((x) => x.id), learn.run.id);
  expect('lesson awards 20 + task 20', sum.lessonPoints === 20 && !!sum.task?.completed && sum.task.points === 40);
  const again = completeLesson(lesson.words.map((x) => x.id));
  expect('repeating a lesson earns nothing', again.lessonPoints === 0);
  threw = false;
  try {
    startTask('learn');
  } catch {
    threw = true;
  }
  expect('task can only be completed once a day', threw);

  console.log('Spell task');
  const spell = startTask('spell');
  for (let i = 0; i < 10; i++) {
    const tq = nextQuestion({ activity: 'spell', mode: 'en2ja', difficulty: 'beginner', taskRunId: spell.run.id });
    const exp = view((d) => d.questions.find((x) => x.id === tq.id)!.priv.expected);
    answerQuestion({ questionId: tq.id, answer: exp });
  }
  const runNow = getTaskRun(spell.run.id);
  expect('run tracks 10/10 answered', runNow.answered === 10 && runNow.correct === 10 && runNow.score === 100);
  threw = false;
  try {
    nextQuestion({ activity: 'spell', mode: 'en2ja', difficulty: 'beginner', taskRunId: spell.run.id });
  } catch {
    threw = true;
  }
  expect('no 11th question for a 10-question task', threw);
  const done = finishTaskRun(spell.run.id);
  expect('finishing a 100% run completes it (+20)', done.completed && done.points === 120);

  console.log('Quiz task and tests');
  const quiz = startTask('quiz');
  const qs = getTestSession(quiz.testId!);
  expect('quiz test created', 'questions' in qs && qs.questions.length === 10);
  const qRes = submitTest(quiz.testId!, {});
  expect('blank quiz fails the task', qRes.score === 0 && !getTaskRun(quiz.run.id).completed && getTaskRun(quiz.run.id).finished);

  const level = createTest({ kind: 'level', level: 'N5', questions: 20 });
  const answers = Object.fromEntries(
    view((d) => d.tests.find((t) => t.id === level.id)!.questions.map((x) => [x.pub.id, x.priv.expected])),
  );
  const lRes = submitTest(level.id, answers);
  expect('perfect N5 level test passes, +50 bonus, unlocks N4', lRes.passed && lRes.score === 100 && lRes.bonus === 50 && lRes.levelUnlocked === 'N4');
  expect('account moved to N4', getCurrentUser()?.unlockedLevel === 'N4');
  expect('resubmitting returns the same result', submitTest(level.id, {}).submittedAt === lRes.submittedAt);
  threw = false;
  try {
    createTest({ kind: 'level', level: 'N2', questions: 10 });
  } catch {
    threw = true;
  }
  expect('locked level refused', threw);

  const timed = createTest({ kind: 'level', level: 'N5', questions: 10 });
  const rec = loadUserData(me.id).tests.find((t) => t.id === timed.id)!;
  rec.startedAt = new Date(Date.now() - 10 * 60_000).toISOString();
  const expired = getTestSession(timed.id);
  expect('expired test auto-submits', 'result' in expired && expired.result.score === 0);

  st = getStats();
  expect('stats add up', st.totalPoints > 0 && st.completedLessons === 2 && st.todayTasksCompleted === 2 && st.tests.length >= 2);

  console.log('Reset');
  resetProgress();
  st = getStats();
  expect('reset clears points, lessons, tests and level', st.totalPoints === 0 && st.completedLessons === 0 && st.tests.length === 0 && getCurrentUser()?.unlockedLevel === 'N5');
}

engines()
  .catch((err) => {
    failed++;
    console.error('  ✗ engine test crashed:', err);
  })
  .finally(() => {
    console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
    process.exit(failed ? 1 : 0);
  });
