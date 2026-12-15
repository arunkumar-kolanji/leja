/** Learn section: build lessons, track viewed / learned / difficult words, and complete lessons. */
import { getWord, levelIndex, LEVELS, wordsAt, type CategoryId, type Level, type Word } from '../data/vocabulary';
import { POINTS, type LessonSummary, type WordProgress } from '../types';
import { localDate, mutate, newId, view, type WordProgressRecord } from './storage';
import { award, summarizeRun, totalsOf, touchActivity } from './scoring';
import { completeRun } from './taskEngine';
import { isValidCategory, shuffle } from './questionEngine';
import { AppError } from './errors';

const blank = (): WordProgressRecord => ({ status: 'seen', views: 0, correct: 0, incorrect: 0, lessonDone: false });

/** Next lesson for a category and level: unseen words first, then difficult ones, then review. */
export function getNextLesson(category: CategoryId, level: Level, size?: number): { words: Word[]; review: boolean } {
  return view((d, u) => {
    if (!isValidCategory(category)) throw new AppError('Unknown category.');
    if (!LEVELS.includes(level)) throw new AppError('Unknown level.');
    if (levelIndex(level) > levelIndex(u.unlockedLevel)) throw new AppError(`${level} is locked.`, 'forbidden');
    const n = Math.min(20, Math.max(3, size || u.settings.wordsPerLesson));
    const all = wordsAt(level, category);
    if (!all.length) return { words: [], review: false };
    const p = d.wordProgress;
    const fresh = all.filter((w) => !p[w.id]?.lessonDone);
    const difficult = all.filter((w) => p[w.id]?.status === 'difficult' && !fresh.includes(w));
    const rest = shuffle(all.filter((w) => !fresh.includes(w) && !difficult.includes(w)));
    return { words: [...fresh, ...shuffle(difficult), ...rest].slice(0, n), review: fresh.length === 0 };
  });
}

export function recordWordView(wordId: string) {
  if (!getWord(wordId)) throw new AppError('Unknown word.', 'not-found');
  mutate((d) => {
    const p = d.wordProgress[wordId] ?? blank();
    p.views++;
    d.wordProgress[wordId] = p;
    touchActivity(d);
  });
}

export function markWord(wordId: string, status: WordProgress['status']) {
  if (!getWord(wordId)) throw new AppError('Unknown word.', 'not-found');
  if (!['seen', 'learned', 'difficult'].includes(status)) throw new AppError('Invalid status.');
  mutate((d) => {
    d.wordProgress[wordId] = { ...(d.wordProgress[wordId] ?? blank()), status };
  });
}

export function completeLesson(wordIds: string[], taskRunId?: string | null): LessonSummary {
  return mutate((d, u) => {
    if (wordIds.length < 3 || wordIds.length > 20) throw new AppError('A lesson has 3–20 words.');
    const list = [...new Set(wordIds)].map(getWord);
    if (list.some((w) => !w)) throw new AppError('Unknown word in lesson.');
    const words = list as Word[];
    const { cat, level } = words[0];
    if (words.some((w) => w.cat !== cat || w.level !== level)) throw new AppError('Lesson words must share a category and level.');
    if (levelIndex(level) > levelIndex(u.unlockedLevel)) throw new AppError('That level is locked.', 'forbidden');
    if (words.some((w) => !d.wordProgress[w.id]?.views)) throw new AppError('View every card in the lesson before completing it.');

    const newWords = words.filter((w) => !d.wordProgress[w.id]?.lessonDone).length;
    for (const w of words) d.wordProgress[w.id].lessonDone = true;

    // Lesson points only when at least half the words are new — reviewing is encouraged but not farmable.
    const id = newId();
    const lessonPoints = newWords >= Math.ceil(words.length / 2) ? award(d, POINTS.lesson, 'lesson', `lesson:${id}`) : 0;
    d.lessons.push({ id, category: cat, level, wordIds: words.map((w) => w.id), newWords, points: lessonPoints, date: localDate(), completedAt: new Date().toISOString() });

    let task = null;
    if (taskRunId) {
      const run = d.taskRuns.find((r) => r.id === taskRunId);
      if (run && run.taskKey === 'learn' && !run.finishedAt) {
        // Words studied add up across lessons until the task's word count is reached.
        const n = Math.min(run.total, run.answered + words.length);
        const stats = { answered: n, correct: n, score: n, maxScore: run.total, points: run.points + lessonPoints };
        if (n >= run.total) task = completeRun(d, run, stats);
        else {
          Object.assign(run, { ...stats, incorrect: 0 });
          task = summarizeRun(run);
        }
      }
    }
    touchActivity(d);
    return {
      lessonPoints,
      newWords,
      message: lessonPoints ? 'Great Job! Lesson complete.' : 'Review complete — keep practicing!',
      testAvailable: true,
      task,
      totals: totalsOf(d),
    };
  });
}
