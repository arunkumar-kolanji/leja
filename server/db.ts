import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './env';

fs.mkdirSync(path.dirname(path.resolve(config.databaseFile)), { recursive: true });

export const db = new Database(config.databaseFile);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'N5',
  unlocked_level TEXT NOT NULL DEFAULT 'N5',
  onboarded INTEGER NOT NULL DEFAULT 0,
  settings TEXT NOT NULL DEFAULT '{}',
  timezone TEXT NOT NULL DEFAULT 'UTC',
  test_postponed_on TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Ledger of every point awarded. UNIQUE(user_id, source, ref) makes every reward claimable once.
CREATE TABLE IF NOT EXISTS points (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  source TEXT NOT NULL,
  ref TEXT NOT NULL,
  local_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, source, ref)
);
CREATE INDEX IF NOT EXISTS idx_points_user_date ON points(user_id, local_date);

CREATE TABLE IF NOT EXISTS activity_days (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  local_date TEXT NOT NULL,
  PRIMARY KEY(user_id, local_date)
);

-- Server-issued practice questions. The expected answer never leaves the server until answered.
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity TEXT NOT NULL,
  mode TEXT NOT NULL,
  word_id TEXT NOT NULL,
  public TEXT NOT NULL,
  private TEXT NOT NULL,
  task_run_id TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  attempts INTEGER NOT NULL DEFAULT 0,
  points INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL DEFAULT 0,
  local_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  answered_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_questions_user ON questions(user_id, activity, created_at);
CREATE INDEX IF NOT EXISTS idx_questions_run ON questions(task_run_id);

CREATE TABLE IF NOT EXISTS word_progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  word_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'seen',
  views INTEGER NOT NULL DEFAULT 0,
  correct INTEGER NOT NULL DEFAULT 0,
  incorrect INTEGER NOT NULL DEFAULT 0,
  lesson_done INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY(user_id, word_id)
);

CREATE TABLE IF NOT EXISTS lessons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  level TEXT NOT NULL,
  word_ids TEXT NOT NULL,
  new_words INTEGER NOT NULL,
  points INTEGER NOT NULL,
  local_date TEXT NOT NULL,
  completed_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_lessons_user ON lessons(user_id, level);

CREATE TABLE IF NOT EXISTS task_runs (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_key TEXT NOT NULL,
  local_date TEXT NOT NULL,
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at TEXT,
  total INTEGER NOT NULL,
  answered INTEGER NOT NULL DEFAULT 0,
  correct INTEGER NOT NULL DEFAULT 0,
  incorrect INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_task_runs_user ON task_runs(user_id, local_date);

CREATE TABLE IF NOT EXISTS tests (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  level TEXT NOT NULL,
  questions TEXT NOT NULL,
  answers TEXT NOT NULL DEFAULT '{}',
  duration_sec INTEGER NOT NULL,
  task_run_id TEXT,
  started_at TEXT NOT NULL,
  submitted_at TEXT,
  total INTEGER NOT NULL,
  correct INTEGER,
  score INTEGER,
  passed INTEGER,
  time_taken_sec INTEGER,
  result TEXT
);
CREATE INDEX IF NOT EXISTS idx_tests_user ON tests(user_id, kind, submitted_at);
`);

export type Row = Record<string, any>;
