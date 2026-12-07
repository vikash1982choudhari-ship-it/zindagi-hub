import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { backup, DatabaseSync } from 'node:sqlite';

export type Language = 'en' | 'hi';
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';
export type AIMode = 'chat' | 'writer' | 'translator' | 'study' | 'planner';
export type TaskPriority = 'high' | 'medium' | 'low';
export type TaskCategory = 'work' | 'personal' | 'health' | 'study';
export type NoteCategory = 'idea' | 'journal' | 'study' | 'quick';
export type ExpenseType = 'expense' | 'income';
export type ExpenseCategory = 'food' | 'transport' | 'bills' | 'shopping' | 'health' | 'salary' | 'other';
export type ReminderRepeat = 'once' | 'daily' | 'weekly';
export type GameType = 'quiz' | 'daily' | 'memory' | 'math' | 'word' | 'pattern';

export interface AuthUserRecord {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}

export interface UserPreferencesRecord {
  language: Language;
  currency: CurrencyCode;
  browserNotifications: boolean;
}

export interface TaskRecord {
  id: string;
  title: string;
  priority: TaskPriority;
  category: TaskCategory;
  dueDate: string;
  completed: boolean;
  createdAt: string;
}

export interface HabitRecord {
  id: string;
  name: string;
  targetDaysPerWeek: number;
  completedDates: string[];
  createdAt: string;
}

export interface ExpenseRecord {
  id: string;
  type: ExpenseType;
  amount: number;
  category: ExpenseCategory;
  note: string;
  date: string;
  createdAt: string;
}

export interface NoteRecord {
  id: string;
  title: string;
  content: string;
  category: NoteCategory;
  pinned: boolean;
  updatedAt: string;
}

export interface ReminderRecord {
  id: string;
  title: string;
  dateTime: string;
  repeat: ReminderRepeat;
  active: boolean;
  dismissedAt?: string;
}

export interface ChatMessageRecord {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  errorCode?: string;
}

export interface ChatThreadRecord {
  id: string;
  title: string;
  mode: AIMode;
  updatedAt: string;
  messages: ChatMessageRecord[];
}

export interface GameScoreHistoryItem {
  id: string;
  game: GameType;
  score: number;
  accuracy: number;
  date: string;
}

export interface PlayerStatsRecord {
  playerName: string;
  totalXp: number;
  gamesPlayed: number;
  dailyStreak: number;
  lastDailyDate: string | null;
  bestScores: Record<GameType, number>;
  recentHistory: GameScoreHistoryItem[];
}

export interface LeaderboardEntryRecord {
  id: string;
  playerName: string;
  game: GameType;
  score: number;
  accuracy: number;
  language: Language;
  createdAt: string;
}

export interface WorkspaceSnapshot {
  settings: UserPreferencesRecord;
  playerStats: PlayerStatsRecord;
  tasks: TaskRecord[];
  habits: HabitRecord[];
  expenses: ExpenseRecord[];
  notes: NoteRecord[];
  reminders: ReminderRecord[];
  aiThreads: ChatThreadRecord[];
}

export interface StorageEnvironmentStatus {
  engine: 'sqlite';
  hostingMode: 'ephemeral-container' | 'persistent-disk';
  durableAcrossRedeploys: boolean;
  customDataDirConfigured: boolean;
  backupCount: number;
  lastBackupAt: string | null;
}

const VALID_GAMES = new Set<GameType>(['quiz', 'daily', 'memory', 'math', 'word', 'pattern']);
const VALID_LANGUAGES = new Set<Language>(['en', 'hi']);
const VALID_CURRENCIES = new Set<CurrencyCode>(['INR', 'USD', 'EUR', 'GBP']);
const VALID_PRIORITIES = new Set<TaskPriority>(['high', 'medium', 'low']);
const VALID_TASK_CATS = new Set<TaskCategory>(['work', 'personal', 'health', 'study']);
const VALID_EXPENSE_CATS = new Set<ExpenseCategory>([
  'food',
  'transport',
  'bills',
  'shopping',
  'health',
  'salary',
  'other',
]);
const VALID_NOTE_CATS = new Set<NoteCategory>(['idea', 'journal', 'study', 'quick']);
const VALID_REPEATS = new Set<ReminderRepeat>(['once', 'daily', 'weekly']);
const VALID_AI_MODES = new Set<AIMode>(['chat', 'writer', 'translator', 'study', 'planner']);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_BACKUPS_TO_KEEP = 5;

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), 'data');
const CONFIGURED_DATA_DIR = process.env.ZINDAGI_DATA_DIR?.trim();
const DATA_DIR = path.resolve(CONFIGURED_DATA_DIR || DEFAULT_DATA_DIR);
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

if (
  DATA_DIR === DIST_DIR ||
  DATA_DIR.startsWith(DIST_DIR + path.sep) ||
  DATA_DIR === PUBLIC_DIR ||
  DATA_DIR.startsWith(PUBLIC_DIR + path.sep)
) {
  throw new Error('ZINDAGI_DATA_DIR must be outside frontend dist/ and public/ directories.');
}

const DB_PATH = path.resolve(DATA_DIR, 'zindagi.db');
const BACKUPS_DIR = path.resolve(DATA_DIR, 'backups');
const LEGACY_LEADERBOARD_FILE = path.resolve(DEFAULT_DATA_DIR, 'leaderboard.json');

let db: DatabaseSync | null = null;
let backupInProgress = false;
let lastBackupAt: string | null = null;

function requireDb(): DatabaseSync {
  if (!db) {
    throw new Error('SQLite database has not been initialized.');
  }
  return db;
}

export function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function normalizeId(val: unknown, prefix: string): string {
  const cleaned = cleanText(val, 64).replace(/[^a-zA-Z0-9._:-]/g, '');
  return cleaned || `${prefix}-${crypto.randomUUID()}`;
}

export function safeIso(val: unknown): string {
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString();
    }
  }
  return new Date().toISOString();
}

export function defaultPreferences(): UserPreferencesRecord {
  return {
    language: 'en',
    currency: 'INR',
    browserNotifications: false,
  };
}

export function defaultPlayerStats(playerName = 'Aarav'): PlayerStatsRecord {
  return {
    playerName,
    totalXp: 0,
    gamesPlayed: 0,
    dailyStreak: 0,
    lastDailyDate: null,
    bestScores: { quiz: 0, daily: 0, memory: 0, math: 0, word: 0, pattern: 0 },
    recentHistory: [],
  };
}

let transactionDepth = 0;

export function withTransaction<T>(fn: () => T): T {
  const database = requireDb();
  const depth = transactionDepth;
  if (depth === 0) {
    database.exec('BEGIN IMMEDIATE');
  } else {
    database.exec(`SAVEPOINT sp_${depth}`);
  }
  transactionDepth += 1;
  try {
    const result = fn();
    if (depth === 0) {
      database.exec('COMMIT');
    } else {
      database.exec(`RELEASE SAVEPOINT sp_${depth}`);
    }
    return result;
  } catch (err) {
    try {
      if (depth === 0) {
        database.exec('ROLLBACK');
      } else {
        database.exec(`ROLLBACK TO SAVEPOINT sp_${depth}`);
        database.exec(`RELEASE SAVEPOINT sp_${depth}`);
      }
    } catch {
      // ignore rollback failure if already rolled back
    }
    throw err;
  } finally {
    transactionDepth = Math.max(0, transactionDepth - 1);
  }
}

function claimScopedId(
  table: 'tasks' | 'habits' | 'expenses' | 'notes' | 'reminders' | 'ai_threads' | 'ai_messages',
  rawId: unknown,
  userId: string,
  prefix: string
): string {
  const database = requireDb();
  const candidate = normalizeId(rawId, prefix);
  const existing = database
    .prepare(`SELECT user_id FROM ${table} WHERE id = ?`)
    .get(candidate) as { user_id: string } | undefined;
  if (existing && existing.user_id !== userId) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return candidate;
}

export function initDatabase(): void {
  if (db) return;

  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  fs.mkdirSync(BACKUPS_DIR, { recursive: true, mode: 0o700 });

  db = new DatabaseSync(DB_PATH, { enableForeignKeyConstraints: true });
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    PRAGMA synchronous = NORMAL;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      user_agent TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_user_sessions_exp ON user_sessions(expires_at);

    CREATE TABLE IF NOT EXISTS user_preferences (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      language TEXT NOT NULL DEFAULT 'en',
      currency TEXT NOT NULL DEFAULT 'INR',
      browser_notifications INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS player_stats (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      player_name TEXT NOT NULL DEFAULT 'Aarav',
      total_xp INTEGER NOT NULL DEFAULT 0,
      games_played INTEGER NOT NULL DEFAULT 0,
      daily_streak INTEGER NOT NULL DEFAULT 0,
      last_daily_date TEXT,
      best_scores_json TEXT NOT NULL,
      recent_history_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS game_scores (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      game TEXT NOT NULL,
      score INTEGER NOT NULL,
      accuracy INTEGER NOT NULL,
      is_daily INTEGER NOT NULL DEFAULT 0,
      played_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_game_scores_user_played ON game_scores(user_id, played_at DESC);

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      priority TEXT NOT NULL,
      category TEXT NOT NULL,
      due_date TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tasks_user_created ON tasks(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS habits (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      target_days_per_week INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_habits_user ON habits(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS habit_completions (
      habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      completed_date TEXT NOT NULL,
      PRIMARY KEY (habit_id, completed_date)
    );
    CREATE INDEX IF NOT EXISTS idx_habit_completions_user ON habit_completions(user_id, completed_date);

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      note TEXT NOT NULL,
      date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_expenses_user_date ON expenses(user_id, date DESC, created_at DESC);

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT NOT NULL,
      pinned INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_notes_user_updated ON notes(user_id, pinned DESC, updated_at DESC);

    CREATE TABLE IF NOT EXISTS reminders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      date_time TEXT NOT NULL,
      repeat TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      dismissed_at TEXT,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_reminders_user_dt ON reminders(user_id, date_time ASC);

    CREATE TABLE IF NOT EXISTS ai_threads (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      mode TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ai_threads_user_updated ON ai_threads(user_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS ai_messages (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL REFERENCES ai_threads(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      text TEXT NOT NULL,
      error_code TEXT,
      timestamp TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_ai_messages_thread ON ai_messages(thread_id, sort_order ASC);

    CREATE TABLE IF NOT EXISTS leaderboard_entries (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      player_name TEXT NOT NULL,
      game TEXT NOT NULL,
      score INTEGER NOT NULL,
      accuracy INTEGER NOT NULL,
      language TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_leaderboard_game_score ON leaderboard_entries(game, score DESC, accuracy DESC);

    CREATE TABLE IF NOT EXISTS sync_migrations (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      migrated_at TEXT NOT NULL,
      source_summary_json TEXT NOT NULL
    );
  `);

  migrateLegacyLeaderboardFile();
  pruneExpiredSessions();
}

function migrateLegacyLeaderboardFile(): void {
  const database = requireDb();
  if (!fs.existsSync(LEGACY_LEADERBOARD_FILE)) return;

  try {
    const raw = fs.readFileSync(LEGACY_LEADERBOARD_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const insertStmt = database.prepare(`
        INSERT OR IGNORE INTO leaderboard_entries (id, user_id, player_name, game, score, accuracy, language, created_at)
        VALUES (?, NULL, ?, ?, ?, ?, ?, ?)
      `);
      withTransaction(() => {
        for (const item of parsed) {
          if (
            typeof item === 'object' &&
            item !== null &&
            typeof item.id === 'string' &&
            typeof item.playerName === 'string' &&
            VALID_GAMES.has(item.game) &&
            typeof item.score === 'number' &&
            Number.isFinite(item.score) &&
            typeof item.accuracy === 'number' &&
            Number.isFinite(item.accuracy)
          ) {
            insertStmt.run(
              cleanText(item.id, 64),
              cleanText(item.playerName, 24) || 'Player',
              item.game,
              Math.max(1, Math.round(item.score)),
              Math.min(100, Math.max(0, Math.round(item.accuracy))),
              item.language === 'hi' ? 'hi' : 'en',
              safeIso(item.createdAt)
            );
          }
        }
      });
    }
    fs.rmSync(LEGACY_LEADERBOARD_FILE, { force: true });
  } catch (err) {
    console.warn('[Zindagi DB] Could not migrate legacy leaderboard file:', err);
  }
}

export async function runDatabaseBackup(reason = 'auto'): Promise<string | null> {
  if (!db || backupInProgress) return null;
  backupInProgress = true;
  try {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true, mode: 0o700 });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const safeReason = reason.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'auto';
    const destPath = path.resolve(BACKUPS_DIR, `zindagi-${stamp}-${safeReason}.sqlite`);
    await backup(db, destPath);
    lastBackupAt = new Date().toISOString();

    const files = fs
      .readdirSync(BACKUPS_DIR)
      .filter((f) => f.startsWith('zindagi-') && f.endsWith('.sqlite'))
      .sort()
      .reverse();
    for (const oldFile of files.slice(MAX_BACKUPS_TO_KEEP)) {
      fs.rmSync(path.resolve(BACKUPS_DIR, oldFile), { force: true });
    }
    return destPath;
  } catch (err) {
    console.error('[Zindagi DB] Backup failed:', err);
    return null;
  } finally {
    backupInProgress = false;
  }
}

export function closeDatabase(): void {
  if (!db) return;
  try {
    db.close();
  } catch {
    // ignore close errors on shutdown
  } finally {
    db = null;
    transactionDepth = 0;
  }
}

function detectOverlayFilesystem(): boolean {
  try {
    if (!fs.existsSync('/proc/mounts')) return false;
    const mounts = fs.readFileSync('/proc/mounts', 'utf-8').split('\n');
    let bestMatchLen = -1;
    let bestFsType = '';
    for (const line of mounts) {
      const parts = line.split(' ');
      if (parts.length < 3) continue;
      const mountPoint = parts[1];
      const fsType = parts[2];
      if (DATA_DIR === mountPoint || DATA_DIR.startsWith(mountPoint === '/' ? '/' : `${mountPoint}/`)) {
        if (mountPoint.length > bestMatchLen) {
          bestMatchLen = mountPoint.length;
          bestFsType = fsType;
        }
      }
    }
    return bestFsType === 'overlay' || bestFsType === 'tmpfs';
  } catch {
    return false;
  }
}

export function getStorageEnvironmentStatus(): StorageEnvironmentStatus {
  const isCloudRun = Boolean(process.env.K_SERVICE || process.env.K_REVISION);
  const isOverlay = detectOverlayFilesystem();
  const ephemeral = isCloudRun || isOverlay;

  let backupFiles: string[] = [];
  try {
    if (fs.existsSync(BACKUPS_DIR)) {
      backupFiles = fs
        .readdirSync(BACKUPS_DIR)
        .filter((f) => f.startsWith('zindagi-') && f.endsWith('.sqlite'))
        .sort()
        .reverse();
    }
  } catch {
    backupFiles = [];
  }

  let detectedLastBackup = lastBackupAt;
  if (!detectedLastBackup && backupFiles.length > 0) {
    try {
      const stat = fs.statSync(path.resolve(BACKUPS_DIR, backupFiles[0]));
      detectedLastBackup = stat.mtime.toISOString();
    } catch {
      // ignore stat errors
    }
  }

  return {
    engine: 'sqlite',
    hostingMode: ephemeral ? 'ephemeral-container' : 'persistent-disk',
    durableAcrossRedeploys: !ephemeral,
    customDataDirConfigured: Boolean(CONFIGURED_DATA_DIR),
    backupCount: backupFiles.length,
    lastBackupAt: detectedLastBackup,
  };
}

// ============================================================================
// Authentication & Session Persistence
// ============================================================================

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  try {
    const candidate = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
    const stored = Buffer.from(hexDigest, 'hex');
    if (candidate.length !== stored.length) return false;
    return crypto.timingSafeEqual(candidate, stored);
  } catch {
    return false;
  }
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function isValidEmail(email: string): boolean {
  return typeof email === 'string' && email.length <= 160 && EMAIL_RE.test(email.trim());
}

export function registerUserAccount(params: {
  email: string;
  password: string;
  displayName: string;
  userAgent?: string;
}):
  | { ok: true; user: AuthUserRecord; sessionToken: string }
  | { ok: false; status: number; code: string; error: string; errorHi: string } {
  const database = requireDb();
  const normalizedEmail = params.email.trim().toLowerCase();
  const cleanName = cleanText(params.displayName, 24).replace(/[<>&"']/g, '') || 'Aarav';

  if (!isValidEmail(normalizedEmail)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_EMAIL',
      error: 'Please enter a valid email address.',
      errorHi: 'कृपया एक मान्य ईमेल पता दर्ज करें।',
    };
  }
  if (params.password.length < 8 || params.password.length > 128) {
    return {
      ok: false,
      status: 400,
      code: 'WEAK_PASSWORD',
      error: 'Password must be between 8 and 128 characters.',
      errorHi: 'पासवर्ड 8 से 128 अक्षरों के बीच होना चाहिए।',
    };
  }
  if (cleanName.length < 2) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_NAME',
      error: 'Display name must be at least 2 characters.',
      errorHi: 'नाम कम से कम 2 अक्षरों का होना चाहिए।',
    };
  }

  const existing = database
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(normalizedEmail) as { id: string } | undefined;
  if (existing) {
    return {
      ok: false,
      status: 409,
      code: 'EMAIL_EXISTS',
      error: 'An account with this email already exists. Please sign in instead.',
      errorHi: 'इस ईमेल से खाता पहले से मौजूद है। कृपया साइन इन करें।',
    };
  }

  const userId = `usr-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const passwordHash = hashPassword(params.password);
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  const initialStats = defaultPlayerStats(cleanName);

  withTransaction(() => {
    database
      .prepare(
        'INSERT INTO users (id, email, display_name, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(userId, normalizedEmail, cleanName, passwordHash, now, now);

    database
      .prepare(
        'INSERT INTO user_preferences (user_id, language, currency, browser_notifications, updated_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(userId, 'en', 'INR', 0, now);

    database
      .prepare(
        `INSERT INTO player_stats (user_id, player_name, total_xp, games_played, daily_streak, last_daily_date, best_scores_json, recent_history_json, updated_at)
         VALUES (?, ?, 0, 0, 0, NULL, ?, '[]', ?)`
      )
      .run(userId, cleanName, JSON.stringify(initialStats.bestScores), now);

    database
      .prepare(
        'INSERT INTO user_sessions (id, user_id, expires_at, created_at, last_seen_at, user_agent) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(tokenHash, userId, expiresAt, now, now, cleanText(params.userAgent, 180));
  });

  return {
    ok: true,
    user: { id: userId, email: normalizedEmail, displayName: cleanName, createdAt: now },
    sessionToken: rawToken,
  };
}

export function loginUserAccount(params: {
  email: string;
  password: string;
  userAgent?: string;
}):
  | { ok: true; user: AuthUserRecord; sessionToken: string }
  | { ok: false; status: number; code: string; error: string; errorHi: string } {
  const database = requireDb();
  const normalizedEmail = params.email.trim().toLowerCase();

  if (!isValidEmail(normalizedEmail) || typeof params.password !== 'string' || !params.password) {
    return {
      ok: false,
      status: 400,
      code: 'BAD_CREDENTIALS',
      error: 'Please enter your email and password.',
      errorHi: 'कृपया अपना ईमेल और पासवर्ड दर्ज करें।',
    };
  }

  const row = database
    .prepare('SELECT id, email, display_name, password_hash, created_at FROM users WHERE email = ?')
    .get(normalizedEmail) as
    | { id: string; email: string; display_name: string; password_hash: string; created_at: string }
    | undefined;

  if (!row || !verifyPassword(params.password, row.password_hash)) {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_LOGIN',
      error: 'Incorrect email or password.',
      errorHi: 'ईमेल या पासवर्ड गलत है।',
    };
  }

  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

  database
    .prepare(
      'INSERT INTO user_sessions (id, user_id, expires_at, created_at, last_seen_at, user_agent) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(tokenHash, row.id, expiresAt, now, now, cleanText(params.userAgent, 180));

  return {
    ok: true,
    user: {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      createdAt: row.created_at,
    },
    sessionToken: rawToken,
  };
}

export function getUserBySessionToken(token: string | null | undefined): AuthUserRecord | null {
  if (!token || typeof token !== 'string' || token.length < 16 || token.length > 256) return null;
  const database = requireDb();
  const tokenHash = hashSessionToken(token);
  const nowIso = new Date().toISOString();

  const row = database
    .prepare(
      `SELECT u.id, u.email, u.display_name, u.created_at, s.expires_at
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = ?`
    )
    .get(tokenHash) as
    | { id: string; email: string; display_name: string; created_at: string; expires_at: string }
    | undefined;

  if (!row) return null;
  if (row.expires_at <= nowIso) {
    database.prepare('DELETE FROM user_sessions WHERE id = ?').run(tokenHash);
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    createdAt: row.created_at,
  };
}

export function revokeSessionToken(token: string | null | undefined): void {
  if (!token || typeof token !== 'string') return;
  const database = requireDb();
  database.prepare('DELETE FROM user_sessions WHERE id = ?').run(hashSessionToken(token));
}

export function deleteUserAccount(
  userId: string,
  password: string
): { ok: true } | { ok: false; status: number; error: string; errorHi: string } {
  const database = requireDb();
  const row = database
    .prepare('SELECT password_hash FROM users WHERE id = ?')
    .get(userId) as { password_hash: string } | undefined;
  if (!row) {
    return { ok: false, status: 404, error: 'Account not found.', errorHi: 'खाता नहीं मिला।' };
  }
  if (!verifyPassword(password, row.password_hash)) {
    return {
      ok: false,
      status: 401,
      error: 'Password verification failed.',
      errorHi: 'पासवर्ड सत्यापित नहीं हो सका।',
    };
  }
  withTransaction(() => {
    database.prepare('DELETE FROM users WHERE id = ?').run(userId);
  });
  return { ok: true };
}

export function pruneExpiredSessions(): void {
  if (!db) return;
  db.prepare('DELETE FROM user_sessions WHERE expires_at <= ?').run(new Date().toISOString());
}

// ============================================================================
// Preferences & Player Stats
// ============================================================================

export function getUserPreferences(userId: string): UserPreferencesRecord {
  const database = requireDb();
  const row = database
    .prepare('SELECT language, currency, browser_notifications FROM user_preferences WHERE user_id = ?')
    .get(userId) as { language: string; currency: string; browser_notifications: number } | undefined;

  if (!row) return defaultPreferences();
  return {
    language: VALID_LANGUAGES.has(row.language as Language) ? (row.language as Language) : 'en',
    currency: VALID_CURRENCIES.has(row.currency as CurrencyCode) ? (row.currency as CurrencyCode) : 'INR',
    browserNotifications: Boolean(row.browser_notifications),
  };
}

export function updateUserPreferences(
  userId: string,
  patch: Partial<UserPreferencesRecord>
): UserPreferencesRecord {
  const database = requireDb();
  const current = getUserPreferences(userId);
  const next: UserPreferencesRecord = {
    language: patch.language && VALID_LANGUAGES.has(patch.language) ? patch.language : current.language,
    currency: patch.currency && VALID_CURRENCIES.has(patch.currency) ? patch.currency : current.currency,
    browserNotifications:
      typeof patch.browserNotifications === 'boolean'
        ? patch.browserNotifications
        : current.browserNotifications,
  };
  const now = new Date().toISOString();
  database
    .prepare(
      `INSERT INTO user_preferences (user_id, language, currency, browser_notifications, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         language = excluded.language,
         currency = excluded.currency,
         browser_notifications = excluded.browser_notifications,
         updated_at = excluded.updated_at`
    )
    .run(userId, next.language, next.currency, next.browserNotifications ? 1 : 0, now);
  return next;
}

function sanitizeBestScores(raw: unknown): Record<GameType, number> {
  const out: Record<GameType, number> = {
    quiz: 0,
    daily: 0,
    memory: 0,
    math: 0,
    word: 0,
    pattern: 0,
  };
  if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    for (const g of VALID_GAMES) {
      const val = obj[g];
      if (typeof val === 'number' && Number.isFinite(val)) {
        out[g] = Math.min(100000, Math.max(0, Math.round(val)));
      }
    }
  }
  return out;
}

function sanitizeRecentHistory(raw: unknown): GameScoreHistoryItem[] {
  if (!Array.isArray(raw)) return [];
  const out: GameScoreHistoryItem[] = [];
  for (let i = 0; i < Math.min(raw.length, 25); i++) {
    const item = raw[i];
    if (
      typeof item === 'object' &&
      item !== null &&
      VALID_GAMES.has((item as { game?: unknown }).game as GameType) &&
      typeof (item as { score?: unknown }).score === 'number' &&
      Number.isFinite((item as { score: number }).score)
    ) {
      const typed = item as { id?: unknown; game: GameType; score: number; accuracy?: unknown; date?: unknown };
      out.push({
        id: normalizeId(typed.id, 'hist'),
        game: typed.game,
        score: Math.min(100000, Math.max(0, Math.round(typed.score))),
        accuracy:
          typeof typed.accuracy === 'number' && Number.isFinite(typed.accuracy)
            ? Math.min(100, Math.max(0, Math.round(typed.accuracy)))
            : 0,
        date: safeIso(typed.date),
      });
    }
  }
  return out;
}

export function getPlayerStats(userId: string): PlayerStatsRecord {
  const database = requireDb();
  const row = database
    .prepare(
      'SELECT player_name, total_xp, games_played, daily_streak, last_daily_date, best_scores_json, recent_history_json FROM player_stats WHERE user_id = ?'
    )
    .get(userId) as
    | {
        player_name: string;
        total_xp: number;
        games_played: number;
        daily_streak: number;
        last_daily_date: string | null;
        best_scores_json: string;
        recent_history_json: string;
      }
    | undefined;

  if (!row) return defaultPlayerStats();
  let bestScores = defaultPlayerStats().bestScores;
  let recentHistory: GameScoreHistoryItem[] = [];
  try {
    bestScores = sanitizeBestScores(JSON.parse(row.best_scores_json));
  } catch {
    // keep default
  }
  try {
    recentHistory = sanitizeRecentHistory(JSON.parse(row.recent_history_json));
  } catch {
    // keep empty
  }

  return {
    playerName: row.player_name || 'Aarav',
    totalXp: row.total_xp || 0,
    gamesPlayed: row.games_played || 0,
    dailyStreak: row.daily_streak || 0,
    lastDailyDate: row.last_daily_date ?? null,
    bestScores,
    recentHistory,
  };
}

export function updatePlayerStats(userId: string, stats: PlayerStatsRecord): PlayerStatsRecord {
  const database = requireDb();
  const cleanName = cleanText(stats.playerName, 24).replace(/[<>&"']/g, '') || 'Aarav';
  const normalized: PlayerStatsRecord = {
    playerName: cleanName.length >= 2 ? cleanName : 'Aarav',
    totalXp: Math.min(10_000_000, Math.max(0, Math.round(stats.totalXp || 0))),
    gamesPlayed: Math.min(100_000, Math.max(0, Math.round(stats.gamesPlayed || 0))),
    dailyStreak: Math.min(10_000, Math.max(0, Math.round(stats.dailyStreak || 0))),
    lastDailyDate:
      typeof stats.lastDailyDate === 'string' && DATE_RE.test(stats.lastDailyDate)
        ? stats.lastDailyDate
        : null,
    bestScores: sanitizeBestScores(stats.bestScores),
    recentHistory: sanitizeRecentHistory(stats.recentHistory),
  };
  const now = new Date().toISOString();
  database
    .prepare(
      `INSERT INTO player_stats (user_id, player_name, total_xp, games_played, daily_streak, last_daily_date, best_scores_json, recent_history_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         player_name = excluded.player_name,
         total_xp = excluded.total_xp,
         games_played = excluded.games_played,
         daily_streak = excluded.daily_streak,
         last_daily_date = excluded.last_daily_date,
         best_scores_json = excluded.best_scores_json,
         recent_history_json = excluded.recent_history_json,
         updated_at = excluded.updated_at`
    )
    .run(
      userId,
      normalized.playerName,
      normalized.totalXp,
      normalized.gamesPlayed,
      normalized.dailyStreak,
      normalized.lastDailyDate,
      JSON.stringify(normalized.bestScores),
      JSON.stringify(normalized.recentHistory),
      now
    );

  return normalized;
}

export function recordUserGameScore(
  userId: string,
  params: { game: GameType; score: number; accuracy: number; isDaily: boolean; todayStr: string; yesterdayStr: string }
): PlayerStatsRecord {
  const database = requireDb();
  const safeScore = Math.min(100000, Math.max(0, Math.round(params.score)));
  const safeAccuracy = Math.min(100, Math.max(0, Math.round(params.accuracy)));
  const now = new Date().toISOString();
  const scoreId = `gsc-${crypto.randomUUID()}`;

  return withTransaction(() => {
    const current = getPlayerStats(userId);
    let nextStreak = current.dailyStreak;
    let nextLastDaily = current.lastDailyDate;
    if (params.isDaily && current.lastDailyDate !== params.todayStr) {
      nextStreak = current.lastDailyDate === params.yesterdayStr ? current.dailyStreak + 1 : 1;
      nextLastDaily = params.todayStr;
    }

    const updated: PlayerStatsRecord = {
      ...current,
      totalXp: current.totalXp + Math.max(10, Math.round(safeScore / 2)),
      gamesPlayed: current.gamesPlayed + 1,
      dailyStreak: nextStreak,
      lastDailyDate: nextLastDaily,
      bestScores: {
        ...current.bestScores,
        [params.game]: Math.max(current.bestScores[params.game] || 0, safeScore),
      },
      recentHistory: [
        {
          id: scoreId,
          game: params.game,
          score: safeScore,
          accuracy: safeAccuracy,
          date: now,
        },
        ...current.recentHistory,
      ].slice(0, 25),
    };

    database
      .prepare(
        'INSERT INTO game_scores (id, user_id, game, score, accuracy, is_daily, played_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(scoreId, userId, params.game, safeScore, safeAccuracy, params.isDaily ? 1 : 0, now);

    return updatePlayerStats(userId, updated);
  });
}

export function listUserGameScores(userId: string): Array<GameScoreHistoryItem & { isDaily: boolean }> {
  const database = requireDb();
  const rows = database
    .prepare('SELECT id, game, score, accuracy, is_daily, played_at FROM game_scores WHERE user_id = ? ORDER BY played_at DESC LIMIT 100')
    .all(userId) as Array<{
    id: string;
    game: string;
    score: number;
    accuracy: number;
    is_daily: number;
    played_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    game: VALID_GAMES.has(r.game as GameType) ? (r.game as GameType) : 'quiz',
    score: r.score,
    accuracy: r.accuracy,
    isDaily: Boolean(r.is_daily),
    date: r.played_at,
  }));
}

// ============================================================================
// Tasks CRUD
// ============================================================================

export function listTasks(userId: string): TaskRecord[] {
  const database = requireDb();
  const rows = database
    .prepare(
      'SELECT id, title, priority, category, due_date, completed, created_at FROM tasks WHERE user_id = ? ORDER BY created_at DESC'
    )
    .all(userId) as Array<{
    id: string;
    title: string;
    priority: string;
    category: string;
    due_date: string;
    completed: number;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    priority: VALID_PRIORITIES.has(r.priority as TaskPriority) ? (r.priority as TaskPriority) : 'medium',
    category: VALID_TASK_CATS.has(r.category as TaskCategory) ? (r.category as TaskCategory) : 'personal',
    dueDate: r.due_date,
    completed: Boolean(r.completed),
    createdAt: r.created_at,
  }));
}

export function upsertTask(userId: string, item: Partial<TaskRecord> & { title: string }): TaskRecord {
  const database = requireDb();
  const id = claimScopedId('tasks', item.id, userId, 'tsk');
  const title = cleanText(item.title, 200);
  if (!title) throw new Error('Task title is required.');
  const priority: TaskPriority = VALID_PRIORITIES.has(item.priority as TaskPriority)
    ? (item.priority as TaskPriority)
    : 'medium';
  const category: TaskCategory = VALID_TASK_CATS.has(item.category as TaskCategory)
    ? (item.category as TaskCategory)
    : 'personal';
  const dueDate =
    typeof item.dueDate === 'string' && DATE_RE.test(item.dueDate)
      ? item.dueDate
      : new Date().toISOString().slice(0, 10);
  const completed = Boolean(item.completed);
  const createdAt = safeIso(item.createdAt);
  const updatedAt = new Date().toISOString();

  database
    .prepare(
      `INSERT INTO tasks (id, user_id, title, priority, category, due_date, completed, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         title = excluded.title,
         priority = excluded.priority,
         category = excluded.category,
         due_date = excluded.due_date,
         completed = excluded.completed,
         updated_at = excluded.updated_at
       WHERE tasks.user_id = excluded.user_id`
    )
    .run(id, userId, title, priority, category, dueDate, completed ? 1 : 0, createdAt, updatedAt);

  return { id, title, priority, category, dueDate, completed, createdAt };
}

export function updateTaskById(
  userId: string,
  taskId: string,
  patch: Partial<TaskRecord>
): TaskRecord | null {
  const database = requireDb();
  const existing = database
    .prepare('SELECT id, title, priority, category, due_date, completed, created_at FROM tasks WHERE id = ? AND user_id = ?')
    .get(taskId, userId) as
    | {
        id: string;
        title: string;
        priority: string;
        category: string;
        due_date: string;
        completed: number;
        created_at: string;
      }
    | undefined;
  if (!existing) return null;

  const title = patch.title !== undefined ? cleanText(patch.title, 200) : existing.title;
  if (!title) throw new Error('Task title cannot be empty.');
  const priority: TaskPriority = VALID_PRIORITIES.has(patch.priority as TaskPriority)
    ? (patch.priority as TaskPriority)
    : (existing.priority as TaskPriority);
  const category: TaskCategory = VALID_TASK_CATS.has(patch.category as TaskCategory)
    ? (patch.category as TaskCategory)
    : (existing.category as TaskCategory);
  const dueDate =
    typeof patch.dueDate === 'string' && DATE_RE.test(patch.dueDate) ? patch.dueDate : existing.due_date;
  const completed = patch.completed !== undefined ? Boolean(patch.completed) : Boolean(existing.completed);

  database
    .prepare(
      'UPDATE tasks SET title = ?, priority = ?, category = ?, due_date = ?, completed = ?, updated_at = ? WHERE id = ? AND user_id = ?'
    )
    .run(title, priority, category, dueDate, completed ? 1 : 0, new Date().toISOString(), taskId, userId);

  return {
    id: existing.id,
    title,
    priority,
    category,
    dueDate,
    completed,
    createdAt: existing.created_at,
  };
}

export function deleteTaskById(userId: string, taskId: string): boolean {
  const database = requireDb();
  const info = database.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(taskId, userId);
  return info.changes > 0;
}

// ============================================================================
// Habits & Completion History CRUD
// ============================================================================

export function listHabits(userId: string): HabitRecord[] {
  const database = requireDb();
  const habitRows = database
    .prepare('SELECT id, name, target_days_per_week, created_at FROM habits WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId) as Array<{
    id: string;
    name: string;
    target_days_per_week: number;
    created_at: string;
  }>;

  const completionRows = database
    .prepare('SELECT habit_id, completed_date FROM habit_completions WHERE user_id = ? ORDER BY completed_date ASC')
    .all(userId) as Array<{ habit_id: string; completed_date: string }>;

  const datesByHabit = new Map<string, string[]>();
  for (const c of completionRows) {
    const arr = datesByHabit.get(c.habit_id) ?? [];
    arr.push(c.completed_date);
    datesByHabit.set(c.habit_id, arr);
  }

  return habitRows.map((h) => ({
    id: h.id,
    name: h.name,
    targetDaysPerWeek: h.target_days_per_week,
    completedDates: datesByHabit.get(h.id) ?? [],
    createdAt: h.created_at,
  }));
}

export function upsertHabit(userId: string, item: Partial<HabitRecord> & { name: string }): HabitRecord {
  const database = requireDb();
  const id = claimScopedId('habits', item.id, userId, 'hab');
  const name = cleanText(item.name, 120);
  if (!name) throw new Error('Habit name is required.');
  const targetDaysPerWeek =
    typeof item.targetDaysPerWeek === 'number' && Number.isFinite(item.targetDaysPerWeek)
      ? Math.min(7, Math.max(1, Math.round(item.targetDaysPerWeek)))
      : 5;
  const createdAt = safeIso(item.createdAt);
  const updatedAt = new Date().toISOString();
  const completedDates = Array.isArray(item.completedDates)
    ? Array.from(new Set(item.completedDates.filter((d): d is string => typeof d === 'string' && DATE_RE.test(d)))).slice(-730)
    : [];

  withTransaction(() => {
    database
      .prepare(
        `INSERT INTO habits (id, user_id, name, target_days_per_week, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           target_days_per_week = excluded.target_days_per_week,
           updated_at = excluded.updated_at
         WHERE habits.user_id = excluded.user_id`
      )
      .run(id, userId, name, targetDaysPerWeek, createdAt, updatedAt);

    const owned = database
      .prepare('SELECT id FROM habits WHERE id = ? AND user_id = ?')
      .get(id, userId) as { id: string } | undefined;
    if (!owned) {
      throw new Error('Habit access denied.');
    }

    database.prepare('DELETE FROM habit_completions WHERE habit_id = ? AND user_id = ?').run(id, userId);
    const ins = database.prepare(
      'INSERT OR IGNORE INTO habit_completions (habit_id, user_id, completed_date) VALUES (?, ?, ?)'
    );
    for (const d of completedDates) {
      ins.run(id, userId, d);
    }
  });

  return { id, name, targetDaysPerWeek, completedDates, createdAt };
}

export function toggleHabitDate(userId: string, habitId: string, dateStr: string): HabitRecord | null {
  if (!DATE_RE.test(dateStr)) throw new Error('Invalid date format.');
  const database = requireDb();

  return withTransaction(() => {
    const habit = database
      .prepare('SELECT id, name, target_days_per_week, created_at FROM habits WHERE id = ? AND user_id = ?')
      .get(habitId, userId) as
      | { id: string; name: string; target_days_per_week: number; created_at: string }
      | undefined;
    if (!habit) return null;

    const existing = database
      .prepare('SELECT 1 FROM habit_completions WHERE habit_id = ? AND user_id = ? AND completed_date = ?')
      .get(habitId, userId, dateStr);
    if (existing) {
      database
        .prepare('DELETE FROM habit_completions WHERE habit_id = ? AND user_id = ? AND completed_date = ?')
        .run(habitId, userId, dateStr);
    } else {
      database
        .prepare('INSERT INTO habit_completions (habit_id, user_id, completed_date) VALUES (?, ?, ?)')
        .run(habitId, userId, dateStr);
    }

    const dates = database
      .prepare('SELECT completed_date FROM habit_completions WHERE habit_id = ? AND user_id = ? ORDER BY completed_date ASC')
      .all(habitId, userId) as Array<{ completed_date: string }>;

    return {
      id: habit.id,
      name: habit.name,
      targetDaysPerWeek: habit.target_days_per_week,
      completedDates: dates.map((d) => d.completed_date),
      createdAt: habit.created_at,
    };
  });
}

export function deleteHabitById(userId: string, habitId: string): boolean {
  const database = requireDb();
  const info = database.prepare('DELETE FROM habits WHERE id = ? AND user_id = ?').run(habitId, userId);
  return info.changes > 0;
}

// ============================================================================
// Expenses & Income CRUD
// ============================================================================

export function listExpenses(userId: string): ExpenseRecord[] {
  const database = requireDb();
  const rows = database
    .prepare(
      'SELECT id, type, amount, category, note, date, created_at FROM expenses WHERE user_id = ? ORDER BY date DESC, created_at DESC'
    )
    .all(userId) as Array<{
    id: string;
    type: string;
    amount: number;
    category: string;
    note: string;
    date: string;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    type: r.type === 'income' ? 'income' : 'expense',
    amount: r.amount,
    category: VALID_EXPENSE_CATS.has(r.category as ExpenseCategory)
      ? (r.category as ExpenseCategory)
      : 'other',
    note: r.note,
    date: r.date,
    createdAt: r.created_at,
  }));
}

export function upsertExpense(
  userId: string,
  item: Partial<ExpenseRecord> & { amount: number }
): ExpenseRecord {
  const database = requireDb();
  const id = claimScopedId('expenses', item.id, userId, 'exp');
  if (typeof item.amount !== 'number' || !Number.isFinite(item.amount) || item.amount <= 0) {
    throw new Error('Amount must be greater than zero.');
  }
  const amount = Math.min(100_000_000, Math.round(item.amount * 100) / 100);
  const type: ExpenseType = item.type === 'income' ? 'income' : 'expense';
  const category: ExpenseCategory = VALID_EXPENSE_CATS.has(item.category as ExpenseCategory)
    ? (item.category as ExpenseCategory)
    : 'other';
  const note = cleanText(item.note, 200) || 'Entry';
  const date =
    typeof item.date === 'string' && DATE_RE.test(item.date)
      ? item.date
      : new Date().toISOString().slice(0, 10);
  const createdAt = safeIso(item.createdAt);
  const updatedAt = new Date().toISOString();

  database
    .prepare(
      `INSERT INTO expenses (id, user_id, type, amount, category, note, date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         type = excluded.type,
         amount = excluded.amount,
         category = excluded.category,
         note = excluded.note,
         date = excluded.date,
         updated_at = excluded.updated_at
       WHERE expenses.user_id = excluded.user_id`
    )
    .run(id, userId, type, amount, category, note, date, createdAt, updatedAt);

  return { id, type, amount, category, note, date, createdAt };
}

export function deleteExpenseById(userId: string, expenseId: string): boolean {
  const database = requireDb();
  const info = database.prepare('DELETE FROM expenses WHERE id = ? AND user_id = ?').run(expenseId, userId);
  return info.changes > 0;
}

// ============================================================================
// Notes CRUD
// ============================================================================

export function listNotes(userId: string): NoteRecord[] {
  const database = requireDb();
  const rows = database
    .prepare('SELECT id, title, content, category, pinned, updated_at FROM notes WHERE user_id = ? ORDER BY pinned DESC, updated_at DESC')
    .all(userId) as Array<{
    id: string;
    title: string;
    content: string;
    category: string;
    pinned: number;
    updated_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    content: r.content,
    category: VALID_NOTE_CATS.has(r.category as NoteCategory) ? (r.category as NoteCategory) : 'quick',
    pinned: Boolean(r.pinned),
    updatedAt: r.updated_at,
  }));
}

export function upsertNote(userId: string, item: Partial<NoteRecord>): NoteRecord {
  const database = requireDb();
  const id = claimScopedId('notes', item.id, userId, 'not');
  const title = cleanText(item.title, 200);
  const content = cleanText(item.content, 10000);
  if (!title && !content) throw new Error('Note title or content is required.');
  const finalTitle = title || content.slice(0, 32);
  const category: NoteCategory = VALID_NOTE_CATS.has(item.category as NoteCategory)
    ? (item.category as NoteCategory)
    : 'quick';
  const pinned = Boolean(item.pinned);
  const updatedAt = safeIso(item.updatedAt);

  database
    .prepare(
      `INSERT INTO notes (id, user_id, title, content, category, pinned, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         title = excluded.title,
         content = excluded.content,
         category = excluded.category,
         pinned = excluded.pinned,
         updated_at = excluded.updated_at
       WHERE notes.user_id = excluded.user_id`
    )
    .run(id, userId, finalTitle, content, category, pinned ? 1 : 0, updatedAt);

  return { id, title: finalTitle, content, category, pinned, updatedAt };
}

export function deleteNoteById(userId: string, noteId: string): boolean {
  const database = requireDb();
  const info = database.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?').run(noteId, userId);
  return info.changes > 0;
}

// ============================================================================
// Reminders CRUD
// ============================================================================

export function listReminders(userId: string): ReminderRecord[] {
  const database = requireDb();
  const rows = database
    .prepare('SELECT id, title, date_time, repeat, active, dismissed_at FROM reminders WHERE user_id = ? ORDER BY date_time ASC')
    .all(userId) as Array<{
    id: string;
    title: string;
    date_time: string;
    repeat: string;
    active: number;
    dismissed_at: string | null;
  }>;

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    dateTime: r.date_time,
    repeat: VALID_REPEATS.has(r.repeat as ReminderRepeat) ? (r.repeat as ReminderRepeat) : 'once',
    active: Boolean(r.active),
    ...(r.dismissed_at ? { dismissedAt: r.dismissed_at } : {}),
  }));
}

export function upsertReminder(
  userId: string,
  item: Partial<ReminderRecord> & { title: string; dateTime: string }
): ReminderRecord {
  const database = requireDb();
  const id = claimScopedId('reminders', item.id, userId, 'rem');
  const title = cleanText(item.title, 200);
  if (!title || typeof item.dateTime !== 'string' || !DATETIME_RE.test(item.dateTime)) {
    throw new Error('Reminder title and valid dateTime are required.');
  }
  const dateTime = item.dateTime.slice(0, 16);
  const repeat: ReminderRepeat = VALID_REPEATS.has(item.repeat as ReminderRepeat)
    ? (item.repeat as ReminderRepeat)
    : 'once';
  const active = item.active !== false;
  const dismissedAt = item.dismissedAt ? safeIso(item.dismissedAt) : null;
  const updatedAt = new Date().toISOString();

  database
    .prepare(
      `INSERT INTO reminders (id, user_id, title, date_time, repeat, active, dismissed_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         title = excluded.title,
         date_time = excluded.date_time,
         repeat = excluded.repeat,
         active = excluded.active,
         dismissed_at = excluded.dismissed_at,
         updated_at = excluded.updated_at
       WHERE reminders.user_id = excluded.user_id`
    )
    .run(id, userId, title, dateTime, repeat, active ? 1 : 0, dismissedAt, updatedAt);

  return {
    id,
    title,
    dateTime,
    repeat,
    active,
    ...(dismissedAt ? { dismissedAt } : {}),
  };
}

export function deleteReminderById(userId: string, reminderId: string): boolean {
  const database = requireDb();
  const info = database.prepare('DELETE FROM reminders WHERE id = ? AND user_id = ?').run(reminderId, userId);
  return info.changes > 0;
}

// ============================================================================
// AI Chat Threads & Messages CRUD
// ============================================================================

export function listAiThreads(userId: string): ChatThreadRecord[] {
  const database = requireDb();
  const threadRows = database
    .prepare('SELECT id, title, mode, updated_at FROM ai_threads WHERE user_id = ? ORDER BY updated_at DESC LIMIT 30')
    .all(userId) as Array<{ id: string; title: string; mode: string; updated_at: string }>;

  if (threadRows.length === 0) return [];

  const messageRows = database
    .prepare(
      'SELECT id, thread_id, role, text, error_code, timestamp FROM ai_messages WHERE user_id = ? ORDER BY sort_order ASC, timestamp ASC'
    )
    .all(userId) as Array<{
    id: string;
    thread_id: string;
    role: string;
    text: string;
    error_code: string | null;
    timestamp: string;
  }>;

  const byThread = new Map<string, ChatMessageRecord[]>();
  for (const m of messageRows) {
    const arr = byThread.get(m.thread_id) ?? [];
    arr.push({
      id: m.id,
      role: m.role === 'assistant' ? 'assistant' : 'user',
      text: m.text,
      timestamp: m.timestamp,
      ...(m.error_code ? { errorCode: m.error_code } : {}),
    });
    byThread.set(m.thread_id, arr);
  }

  return threadRows.map((th) => ({
    id: th.id,
    title: th.title,
    mode: VALID_AI_MODES.has(th.mode as AIMode) ? (th.mode as AIMode) : 'chat',
    updatedAt: th.updated_at,
    messages: byThread.get(th.id) ?? [],
  }));
}

export function upsertAiThread(userId: string, thread: Partial<ChatThreadRecord>): ChatThreadRecord {
  const database = requireDb();
  const id = claimScopedId('ai_threads', thread.id, userId, 'th');
  const title = cleanText(thread.title, 120) || 'Conversation';
  const mode: AIMode = VALID_AI_MODES.has(thread.mode as AIMode) ? (thread.mode as AIMode) : 'chat';
  const updatedAt = safeIso(thread.updatedAt);

  const cleanMessages: ChatMessageRecord[] = [];
  if (Array.isArray(thread.messages)) {
    for (let i = 0; i < Math.min(thread.messages.length, 60); i++) {
      const m = thread.messages[i];
      if (!m || (m.role !== 'user' && m.role !== 'assistant')) continue;
      const text = cleanText(m.text, 8000);
      if (!text) continue;
      cleanMessages.push({
        id: claimScopedId('ai_messages', m.id, userId, 'm'),
        role: m.role,
        text,
        timestamp: safeIso(m.timestamp),
        ...(typeof m.errorCode === 'string' && m.errorCode
          ? { errorCode: cleanText(m.errorCode, 40) }
          : {}),
      });
    }
  }

  withTransaction(() => {
    database
      .prepare(
        `INSERT INTO ai_threads (id, user_id, title, mode, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           mode = excluded.mode,
           updated_at = excluded.updated_at
         WHERE ai_threads.user_id = excluded.user_id`
      )
      .run(id, userId, title, mode, updatedAt);

    const owned = database
      .prepare('SELECT id FROM ai_threads WHERE id = ? AND user_id = ?')
      .get(id, userId) as { id: string } | undefined;
    if (!owned) {
      throw new Error('AI thread access denied.');
    }

    database.prepare('DELETE FROM ai_messages WHERE thread_id = ? AND user_id = ?').run(id, userId);
    const insMsg = database.prepare(
      'INSERT INTO ai_messages (id, thread_id, user_id, role, text, error_code, timestamp, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    cleanMessages.forEach((m, idx) => {
      insMsg.run(m.id, id, userId, m.role, m.text, m.errorCode ?? null, m.timestamp, idx);
    });
  });

  return { id, title, mode, updatedAt, messages: cleanMessages };
}

export function deleteAiThreadById(userId: string, threadId: string): boolean {
  const database = requireDb();
  const info = database.prepare('DELETE FROM ai_threads WHERE id = ? AND user_id = ?').run(threadId, userId);
  return info.changes > 0;
}

// ============================================================================
// Leaderboard Persistence (SQLite)
// ============================================================================

export function listLeaderboardEntries(game: string = 'all'): LeaderboardEntryRecord[] {
  const database = requireDb();
  const rows = (
    game !== 'all' && VALID_GAMES.has(game as GameType)
      ? database
          .prepare(
            'SELECT id, player_name, game, score, accuracy, language, created_at FROM leaderboard_entries WHERE game = ? ORDER BY score DESC, accuracy DESC LIMIT 50'
          )
          .all(game)
      : database
          .prepare(
            'SELECT id, player_name, game, score, accuracy, language, created_at FROM leaderboard_entries ORDER BY score DESC, accuracy DESC LIMIT 50'
          )
          .all()
  ) as Array<{
    id: string;
    player_name: string;
    game: string;
    score: number;
    accuracy: number;
    language: string;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    playerName: r.player_name,
    game: VALID_GAMES.has(r.game as GameType) ? (r.game as GameType) : 'quiz',
    score: r.score,
    accuracy: r.accuracy,
    language: r.language === 'hi' ? 'hi' : 'en',
    createdAt: r.created_at,
  }));
}

export function insertLeaderboardEntry(params: {
  userId: string | null;
  playerName: string;
  game: GameType;
  score: number;
  accuracy: number;
  language: Language;
}): LeaderboardEntryRecord {
  const database = requireDb();
  const id = `lb-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const createdAt = new Date().toISOString();

  withTransaction(() => {
    database
      .prepare(
        'INSERT INTO leaderboard_entries (id, user_id, player_name, game, score, accuracy, language, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        id,
        params.userId,
        params.playerName,
        params.game,
        params.score,
        params.accuracy,
        params.language,
        createdAt
      );

    database
      .prepare(
        `DELETE FROM leaderboard_entries
         WHERE id NOT IN (
           SELECT id FROM leaderboard_entries ORDER BY score DESC, accuracy DESC, created_at DESC LIMIT 200
         )`
      )
      .run();
  });

  return {
    id,
    playerName: params.playerName,
    game: params.game,
    score: params.score,
    accuracy: params.accuracy,
    language: params.language,
    createdAt,
  };
}

// ============================================================================
// Full Workspace Snapshot, Migration & Restore (Atomic Transactions)
// ============================================================================

export function getUserWorkspace(userId: string): WorkspaceSnapshot {
  return {
    settings: getUserPreferences(userId),
    playerStats: getPlayerStats(userId),
    tasks: listTasks(userId),
    habits: listHabits(userId),
    expenses: listExpenses(userId),
    notes: listNotes(userId),
    reminders: listReminders(userId),
    aiThreads: listAiThreads(userId),
  };
}

export function clearUserWorkspace(userId: string): WorkspaceSnapshot {
  const database = requireDb();
  const userRow = database
    .prepare('SELECT display_name FROM users WHERE id = ?')
    .get(userId) as { display_name: string } | undefined;
  const resetStats = defaultPlayerStats(userRow?.display_name || 'Aarav');

  withTransaction(() => {
    database.prepare('DELETE FROM tasks WHERE user_id = ?').run(userId);
    database.prepare('DELETE FROM habit_completions WHERE user_id = ?').run(userId);
    database.prepare('DELETE FROM habits WHERE user_id = ?').run(userId);
    database.prepare('DELETE FROM expenses WHERE user_id = ?').run(userId);
    database.prepare('DELETE FROM notes WHERE user_id = ?').run(userId);
    database.prepare('DELETE FROM reminders WHERE user_id = ?').run(userId);
    database.prepare('DELETE FROM ai_messages WHERE user_id = ?').run(userId);
    database.prepare('DELETE FROM ai_threads WHERE user_id = ?').run(userId);
    database.prepare('DELETE FROM game_scores WHERE user_id = ?').run(userId);
    updatePlayerStats(userId, resetStats);
  });

  return getUserWorkspace(userId);
}

export interface WorkspaceMigrationInput {
  settings?: Partial<UserPreferencesRecord>;
  playerStats?: Partial<PlayerStatsRecord>;
  tasks?: Array<Partial<TaskRecord>>;
  habits?: Array<Partial<HabitRecord>>;
  expenses?: Array<Partial<ExpenseRecord>>;
  notes?: Array<Partial<NoteRecord>>;
  reminders?: Array<Partial<ReminderRecord>>;
  aiThreads?: Array<Partial<ChatThreadRecord>>;
}

export function migrateWorkspaceData(
  userId: string,
  payload: WorkspaceMigrationInput
): {
  verified: boolean;
  importedCounts: {
    tasks: number;
    habits: number;
    expenses: number;
    notes: number;
    reminders: number;
    aiThreads: number;
  };
  workspace: WorkspaceSnapshot;
} {
  const database = requireDb();
  const importedCounts = {
    tasks: 0,
    habits: 0,
    expenses: 0,
    notes: 0,
    reminders: 0,
    aiThreads: 0,
  };

  withTransaction(() => {
    if (payload.settings) {
      updateUserPreferences(userId, payload.settings);
    }

    if (payload.playerStats) {
      const currentStats = getPlayerStats(userId);
      const incoming = payload.playerStats;
      const incomingBest = sanitizeBestScores(incoming.bestScores);
      const mergedBest: Record<GameType, number> = { ...currentStats.bestScores };
      for (const g of VALID_GAMES) {
        mergedBest[g] = Math.max(currentStats.bestScores[g] || 0, incomingBest[g] || 0);
      }

      const incomingHistory = sanitizeRecentHistory(incoming.recentHistory);
      const seenHistIds = new Set(currentStats.recentHistory.map((h) => h.id));
      const mergedHistory = [
        ...currentStats.recentHistory,
        ...incomingHistory.filter((h) => !seenHistIds.has(h.id)),
      ]
        .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
        .slice(0, 25);

      const incomingName = cleanText(incoming.playerName, 24).replace(/[<>&"']/g, '');
      updatePlayerStats(userId, {
        playerName:
          currentStats.gamesPlayed > 0
            ? currentStats.playerName
            : incomingName.length >= 2
              ? incomingName
              : currentStats.playerName,
        totalXp: Math.max(currentStats.totalXp, Math.round(incoming.totalXp || 0)),
        gamesPlayed: Math.max(currentStats.gamesPlayed, Math.round(incoming.gamesPlayed || 0)),
        dailyStreak: Math.max(currentStats.dailyStreak, Math.round(incoming.dailyStreak || 0)),
        lastDailyDate: currentStats.lastDailyDate || incoming.lastDailyDate || null,
        bestScores: mergedBest,
        recentHistory: mergedHistory,
      });
    }

    if (Array.isArray(payload.tasks)) {
      const existingIds = new Set(listTasks(userId).map((t) => t.id));
      for (const item of payload.tasks.slice(0, 500)) {
        if (!item || typeof item.title !== 'string' || !item.title.trim()) continue;
        const id = normalizeId(item.id, 'tsk');
        if (existingIds.has(id)) continue;
        upsertTask(userId, { ...item, id, title: item.title });
        existingIds.add(id);
        importedCounts.tasks += 1;
      }
    }

    if (Array.isArray(payload.habits)) {
      const existingHabits = new Map(listHabits(userId).map((h) => [h.id, h]));
      for (const item of payload.habits.slice(0, 100)) {
        if (!item || typeof item.name !== 'string' || !item.name.trim()) continue;
        const id = normalizeId(item.id, 'hab');
        const prev = existingHabits.get(id);
        const incomingDates = Array.isArray(item.completedDates)
          ? item.completedDates.filter((d): d is string => typeof d === 'string' && DATE_RE.test(d))
          : [];
        const mergedDates = prev
          ? Array.from(new Set([...prev.completedDates, ...incomingDates]))
          : incomingDates;
        upsertHabit(userId, {
          ...item,
          id,
          name: item.name,
          completedDates: mergedDates,
        });
        if (!prev) importedCounts.habits += 1;
      }
    }

    if (Array.isArray(payload.expenses)) {
      const existingIds = new Set(listExpenses(userId).map((e) => e.id));
      for (const item of payload.expenses.slice(0, 2000)) {
        if (!item || typeof item.amount !== 'number' || !Number.isFinite(item.amount) || item.amount <= 0) {
          continue;
        }
        const id = normalizeId(item.id, 'exp');
        if (existingIds.has(id)) continue;
        upsertExpense(userId, { ...item, id, amount: item.amount });
        existingIds.add(id);
        importedCounts.expenses += 1;
      }
    }

    if (Array.isArray(payload.notes)) {
      const existingIds = new Set(listNotes(userId).map((n) => n.id));
      for (const item of payload.notes.slice(0, 500)) {
        if (!item || (!cleanText(item.title, 200) && !cleanText(item.content, 10000))) continue;
        const id = normalizeId(item.id, 'not');
        if (existingIds.has(id)) continue;
        upsertNote(userId, { ...item, id });
        existingIds.add(id);
        importedCounts.notes += 1;
      }
    }

    if (Array.isArray(payload.reminders)) {
      const existingIds = new Set(listReminders(userId).map((r) => r.id));
      for (const item of payload.reminders.slice(0, 200)) {
        if (
          !item ||
          typeof item.title !== 'string' ||
          !item.title.trim() ||
          typeof item.dateTime !== 'string' ||
          !DATETIME_RE.test(item.dateTime)
        ) {
          continue;
        }
        const id = normalizeId(item.id, 'rem');
        if (existingIds.has(id)) continue;
        upsertReminder(userId, { ...item, id, title: item.title, dateTime: item.dateTime });
        existingIds.add(id);
        importedCounts.reminders += 1;
      }
    }

    if (Array.isArray(payload.aiThreads)) {
      const existingIds = new Set(listAiThreads(userId).map((th) => th.id));
      for (const item of payload.aiThreads.slice(0, 30)) {
        if (!item) continue;
        const id = normalizeId(item.id, 'th');
        if (existingIds.has(id)) continue;
        upsertAiThread(userId, { ...item, id });
        existingIds.add(id);
        importedCounts.aiThreads += 1;
      }
    }

    database
      .prepare(
        `INSERT INTO sync_migrations (user_id, migrated_at, source_summary_json)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           migrated_at = excluded.migrated_at,
           source_summary_json = excluded.source_summary_json`
      )
      .run(userId, new Date().toISOString(), JSON.stringify(importedCounts));
  });

  const workspace = getUserWorkspace(userId);
  return {
    verified: true,
    importedCounts,
    workspace,
  };
}

export function restoreWorkspaceFromBackup(
  userId: string,
  payload: WorkspaceMigrationInput
): WorkspaceSnapshot {
  const database = requireDb();

  withTransaction(() => {
    if (payload.settings) {
      updateUserPreferences(userId, payload.settings);
    }

    if (payload.playerStats) {
      updatePlayerStats(userId, {
        ...defaultPlayerStats(),
        ...payload.playerStats,
        bestScores: sanitizeBestScores(payload.playerStats.bestScores),
        recentHistory: sanitizeRecentHistory(payload.playerStats.recentHistory),
      });
    }

    if (Array.isArray(payload.tasks)) {
      database.prepare('DELETE FROM tasks WHERE user_id = ?').run(userId);
      for (const item of payload.tasks.slice(0, 500)) {
        if (!item || typeof item.title !== 'string' || !item.title.trim()) continue;
        upsertTask(userId, { ...item, title: item.title });
      }
    }

    if (Array.isArray(payload.habits)) {
      database.prepare('DELETE FROM habit_completions WHERE user_id = ?').run(userId);
      database.prepare('DELETE FROM habits WHERE user_id = ?').run(userId);
      for (const item of payload.habits.slice(0, 100)) {
        if (!item || typeof item.name !== 'string' || !item.name.trim()) continue;
        upsertHabit(userId, { ...item, name: item.name });
      }
    }

    if (Array.isArray(payload.expenses)) {
      database.prepare('DELETE FROM expenses WHERE user_id = ?').run(userId);
      for (const item of payload.expenses.slice(0, 2000)) {
        if (!item || typeof item.amount !== 'number' || !Number.isFinite(item.amount) || item.amount <= 0) {
          continue;
        }
        upsertExpense(userId, { ...item, amount: item.amount });
      }
    }

    if (Array.isArray(payload.notes)) {
      database.prepare('DELETE FROM notes WHERE user_id = ?').run(userId);
      for (const item of payload.notes.slice(0, 500)) {
        if (!item || (!cleanText(item.title, 200) && !cleanText(item.content, 10000))) continue;
        upsertNote(userId, item);
      }
    }

    if (Array.isArray(payload.reminders)) {
      database.prepare('DELETE FROM reminders WHERE user_id = ?').run(userId);
      for (const item of payload.reminders.slice(0, 200)) {
        if (
          !item ||
          typeof item.title !== 'string' ||
          !item.title.trim() ||
          typeof item.dateTime !== 'string' ||
          !DATETIME_RE.test(item.dateTime)
        ) {
          continue;
        }
        upsertReminder(userId, { ...item, title: item.title, dateTime: item.dateTime });
      }
    }

    if (Array.isArray(payload.aiThreads)) {
      database.prepare('DELETE FROM ai_messages WHERE user_id = ?').run(userId);
      database.prepare('DELETE FROM ai_threads WHERE user_id = ?').run(userId);
      for (const item of payload.aiThreads.slice(0, 30)) {
        if (!item) continue;
        upsertAiThread(userId, item);
      }
    }
  });

  return getUserWorkspace(userId);
}
