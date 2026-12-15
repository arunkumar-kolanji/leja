import type { CategoryId, Level } from './data/vocabulary';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export type Activity = 'speak' | 'spell' | 'write';

/** Question modes. Tests reuse en2ja, ja2en, romaji2ja, mc and blanks. */
export type Mode =
  | 'en2ja' // show English, answer in Japanese
  | 'ja2en' // show Japanese, answer in English
  | 'ja2romaji'
  | 'romaji2ja'
  | 'missing' // one hidden character, pick from tiles
  | 'mc' // Japanese word, pick English meaning
  | 'blanks' // several hidden characters, type them
  | 'say' // microphone pronunciation
  | 'listen' // hear audio, type the word
  | 'write'; // handwriting

export interface Settings {
  showRomaji: boolean;
  showEnglish: boolean;
  playAudio: boolean;
  autoPlay: boolean;
  difficulty: Difficulty;
  wordsPerLesson: number;
  dailyTarget: number;
  speechRate: number;
  romajiInput: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  showRomaji: true,
  showEnglish: true,
  playAudio: true,
  autoPlay: false,
  difficulty: 'beginner',
  wordsPerLesson: 10,
  dailyTarget: 100,
  speechRate: 0.85,
  romajiInput: true,
};

export interface User {
  id: string;
  email: string;
  name: string;
  level: Level;
  unlockedLevel: Level;
  onboarded: boolean;
  settings: Settings;
  /** True for the built-in demo account (demo@leja.com). */
  demo: boolean;
  createdAt: string;
}

/** Everything the client needs to render a question — never the answer. */
export interface PublicQuestion {
  id: string;
  mode: Mode;
  category: CategoryId;
  level: Level;
  kind: 'kana' | 'word';
  /** English meaning (prompt for en2ja / write). */
  en?: string;
  /** Japanese display form (prompt for ja2en / mc / say). */
  ja?: string;
  /** Kana reading — sent only when the question needs it (say/listen audio, beginner hints). */
  kana?: string;
  romaji?: string;
  /** For masked modes: the word with ＿ placeholders. */
  masked?: string;
  blanks?: number;
  options?: string[];
  /** Handwriting: number of character cells and which script is expected. */
  cells?: number;
  script?: 'hiragana' | 'katakana' | 'kanji';
  instruction: string;
}

export interface Solution {
  ja: string;
  kana: string;
  kanji?: string;
  romaji: string;
  en: string;
  /** The exact string expected for this question (e.g. the missing characters). */
  expected: string;
}

export interface AnswerResult {
  correct: boolean;
  firstAttempt: boolean;
  points: number;
  explanation?: string;
  note?: string;
  solution: Solution;
  /** Pronunciation similarity 0–100 for "say" questions. */
  pronunciation?: { score: number; heard: string };
  totals: { today: number; total: number };
}

export interface HandwritingCell {
  index: number;
  expected: string;
  recognized: string | null;
  candidates: string[];
  status: 'correct' | 'incorrect' | 'missing' | 'uncertain';
}

export interface HandwritingResult {
  status: 'graded' | 'uncertain';
  message: string;
  recognized: string;
  cells: HandwritingCell[];
  accuracy: number;
  score: number;
  maxScore: number;
  points: number;
  correct: boolean;
  firstAttempt: boolean;
  solution: Solution;
  totals: { today: number; total: number };
}

export type TaskKey = 'learn' | 'spell' | 'write' | 'speak' | 'quiz';

export interface TaskDef {
  key: TaskKey;
  name: string;
  description: string;
  section: 'learn' | 'spell' | 'write' | 'speak' | 'tests';
  totalQuestions: number;
  /** Minimum percentage of the maximum score needed to complete the task. */
  requiredPercent: number;
  maxScore: number;
  minutes: number;
  reward: number;
}

export const TASKS: TaskDef[] = [
  { key: 'learn', name: 'Learn 10 Japanese Words', description: 'Study a 10-word lesson card by card. Listen to each word and mark the ones you know.', section: 'learn', totalQuestions: 10, requiredPercent: 100, maxScore: 10, minutes: 5, reward: 20 },
  { key: 'spell', name: 'Complete 10 Spelling Questions', description: 'Answer 10 spelling questions in any game mode.', section: 'spell', totalQuestions: 10, requiredPercent: 60, maxScore: 100, minutes: 6, reward: 20 },
  { key: 'write', name: 'Write 5 Japanese Words', description: 'Handwrite 5 Japanese words on the canvas.', section: 'write', totalQuestions: 5, requiredPercent: 60, maxScore: 100, minutes: 8, reward: 20 },
  { key: 'speak', name: 'Complete 10 Speaking Exercises', description: 'Say 10 Japanese words aloud using your microphone (or listen-and-type if your browser has no speech recognition).', section: 'speak', totalQuestions: 10, requiredPercent: 60, maxScore: 200, minutes: 6, reward: 20 },
  { key: 'quiz', name: 'Complete a Vocabulary Quiz', description: 'A 10-question mixed vocabulary quiz from words you have studied.', section: 'tests', totalQuestions: 10, requiredPercent: 60, maxScore: 100, minutes: 5, reward: 20 },
];

export interface TaskStatus extends TaskDef {
  completed: boolean;
  activeRunId: string | null;
  bestScore: number | null;
}

export interface TaskRunSummary {
  id: string;
  taskKey: TaskKey;
  date: string;
  total: number;
  answered: number;
  correct: number;
  incorrect: number;
  score: number;
  maxScore: number;
  accuracy: number;
  points: number;
  completed: boolean;
  finished: boolean;
}

export type TestKind = 'level' | 'lesson' | 'quiz' | 'placement';

export const TEST_LENGTHS = [
  { questions: 10, minutes: 5 },
  { questions: 20, minutes: 10 },
  { questions: 30, minutes: 15 },
  { questions: 50, minutes: 25 },
];

export const PASS_PERCENT = 70;

export interface TestSession {
  id: string;
  kind: TestKind;
  level: Level;
  questions: PublicQuestion[];
  answers: Record<string, string>;
  durationSec: number;
  startedAt: string;
  /** Clock reading when the session was loaded (kept for timer maths). */
  serverNow: string;
  submitted: boolean;
}

export interface TestQuestionResult {
  question: PublicQuestion;
  answer: string;
  correct: boolean;
  explanation?: string;
  solution: Solution;
}

export interface TestResult {
  id: string;
  kind: TestKind;
  level: Level;
  total: number;
  correct: number;
  incorrect: number;
  score: number;
  accuracy: number;
  timeTakenSec: number;
  passed: boolean;
  bonus: number;
  points: number;
  submittedAt: string;
  details: TestQuestionResult[];
  weakAreas: { label: string; accuracy: number; count: number }[];
  previous: { score: number; submittedAt: string } | null;
  levelUnlocked: Level | null;
  suggestedLevel?: Level;
  retake: { kind: TestKind; level: Level; questions: number; wordIds?: string[] };
}

export interface Stats {
  totalPoints: number;
  todayPoints: number;
  weekPoints: number;
  monthPoints: number;
  dailyTarget: number;
  level: Level;
  unlockedLevel: Level;
  accuracy: number;
  answered: number;
  completedLessons: number;
  completedTasks: number;
  todayTasksCompleted: number;
  wordsLearned: number;
  wordsSeen: number;
  streak: number;
  bestStreak: number;
  last14: { date: string; points: number }[];
  bySource: { source: string; points: number }[];
  tests: { id: string; kind: TestKind; level: Level; score: number; passed: boolean; submittedAt: string }[];
  levelReadiness: { lessonsAtLevel: number; required: number; ready: boolean; postponed: boolean; passed: boolean };
}

export interface LessonSummary {
  lessonPoints: number;
  newWords: number;
  message: string;
  testAvailable: boolean;
  task?: TaskRunSummary | null;
  totals: { today: number; total: number };
}

export interface WordProgress {
  wordId: string;
  status: 'seen' | 'learned' | 'difficult';
  views: number;
  correct: number;
  incorrect: number;
}

/** Points awarded per activity (see README "Scoring"). */
export const POINTS = {
  spell: 10,
  vocab: 10,
  write: 20,
  speak: 20,
  speakTyped: 10,
  lesson: 20,
  task: 20,
  testPass: 50,
} as const;

/** Lessons a learner must complete at their current level before the level test is offered. */
export const LESSONS_FOR_LEVEL_TEST = 5;
