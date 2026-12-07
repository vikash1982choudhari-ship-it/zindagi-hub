import type {
  AIMode,
  AppSettings,
  ChatMessage,
  ChatThread,
  CurrencyCode,
  ExpenseCategory,
  ExpenseItem,
  GameType,
  HabitItem,
  Language,
  NoteCategory,
  NoteItem,
  PlayerStats,
  ReminderItem,
  ReminderRepeat,
  TaskCategory,
  TaskItem,
  TaskPriority,
} from '../types';

export const MAX_BACKUP_BYTES = 2 * 1024 * 1024; // 2 MB

const VALID_LANGUAGES = new Set<Language>(['en', 'hi']);
const VALID_CURRENCIES = new Set<CurrencyCode>(['INR', 'USD', 'EUR', 'GBP']);
const VALID_TASK_PRIORITIES = new Set<TaskPriority>(['high', 'medium', 'low']);
const VALID_TASK_CATEGORIES = new Set<TaskCategory>(['work', 'personal', 'health', 'study']);
const VALID_EXPENSE_CATEGORIES = new Set<ExpenseCategory>([
  'food',
  'transport',
  'bills',
  'shopping',
  'health',
  'salary',
  'other',
]);
const VALID_NOTE_CATEGORIES = new Set<NoteCategory>(['idea', 'journal', 'study', 'quick']);
const VALID_REPEATS = new Set<ReminderRepeat>(['once', 'daily', 'weekly']);
const VALID_AI_MODES = new Set<AIMode>(['chat', 'writer', 'translator', 'study', 'planner']);
const VALID_GAMES: GameType[] = ['quiz', 'daily', 'memory', 'math', 'word', 'pattern'];
const VALID_GAME_SET = new Set<GameType>(VALID_GAMES);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?/;

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function safeId(val: unknown, prefix: string, index: number): string {
  const cleaned = cleanText(val, 64)
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || `${prefix}-${Date.now()}-${index}`;
}

function safeIso(val: unknown): string {
  if (typeof val === 'string') {
    const t = Date.parse(val);
    if (!Number.isNaN(t)) return new Date(t).toISOString();
  }
  return new Date().toISOString();
}

export interface BackupPayload {
  app: 'zindagi-hub';
  version: number;
  exportedAt: string;
  settings: AppSettings;
  playerStats: PlayerStats;
  tasks: TaskItem[];
  habits: HabitItem[];
  expenses: ExpenseItem[];
  notes: NoteItem[];
  reminders: ReminderItem[];
  aiThreads: ChatThread[];
}

export interface RestoreSummary {
  tasks: number;
  habits: number;
  expenses: number;
  notes: number;
  reminders: number;
  aiThreads: number;
  hasSettings: boolean;
  hasPlayerStats: boolean;
}

export interface ParsedBackupData {
  settings?: AppSettings;
  playerStats?: PlayerStats;
  tasks?: TaskItem[];
  habits?: HabitItem[];
  expenses?: ExpenseItem[];
  notes?: NoteItem[];
  reminders?: ReminderItem[];
  aiThreads?: ChatThread[];
}

export function buildBackupPayload(data: {
  settings: AppSettings;
  playerStats: PlayerStats;
  tasks: TaskItem[];
  habits: HabitItem[];
  expenses: ExpenseItem[];
  notes: NoteItem[];
  reminders: ReminderItem[];
  aiThreads: ChatThread[];
}): BackupPayload {
  return {
    app: 'zindagi-hub',
    version: 2,
    exportedAt: new Date().toISOString(),
    ...data,
  };
}

export function parseAndValidateBackup(
  rawJson: string
):
  | { ok: true; data: ParsedBackupData; summary: RestoreSummary }
  | { ok: false; error: string; errorHi: string } {
  if (typeof rawJson !== 'string' || !rawJson.trim()) {
    return {
      ok: false,
      error: 'Backup file is empty.',
      errorHi: 'बैकअप फ़ाइल खाली है।',
    };
  }

  if (new Blob([rawJson]).size > MAX_BACKUP_BYTES) {
    return {
      ok: false,
      error: 'Backup file exceeds the 2 MB safety limit.',
      errorHi: 'बैकअप फ़ाइल 2 MB की सुरक्षा सीमा से बड़ी है।',
    };
  }

  let rawParsed: unknown;
  try {
    rawParsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'Invalid JSON format. Please choose a valid Zindagi Hub backup file.',
      errorHi: 'अमान्य JSON फ़ाइल। कृपया सही ज़िन्दगी हब बैकअप फ़ाइल चुनें।',
    };
  }

  if (!isPlainObject(rawParsed)) {
    return {
      ok: false,
      error: 'Malformed backup file structure.',
      errorHi: 'बैकअप फ़ाइल की संरचना सही नहीं है।',
    };
  }

  const recognizedKeys = [
    'tasks',
    'habits',
    'expenses',
    'notes',
    'reminders',
    'aiThreads',
    'playerStats',
    'settings',
  ];
  const hasAnySection = recognizedKeys.some((k) => k in rawParsed);
  if (!hasAnySection) {
    return {
      ok: false,
      error: 'This JSON file does not contain Zindagi Hub backup data.',
      errorHi: 'इस JSON फ़ाइल में ज़िन्दगी हब का बैकअप डेटा नहीं मिला।',
    };
  }

  const data: ParsedBackupData = {};
  const summary: RestoreSummary = {
    tasks: 0,
    habits: 0,
    expenses: 0,
    notes: 0,
    reminders: 0,
    aiThreads: 0,
    hasSettings: false,
    hasPlayerStats: false,
  };

  if (isPlainObject(rawParsed.settings)) {
    const s = rawParsed.settings;
    data.settings = {
      language: VALID_LANGUAGES.has(s.language as Language) ? (s.language as Language) : 'en',
      currency: VALID_CURRENCIES.has(s.currency as CurrencyCode) ? (s.currency as CurrencyCode) : 'INR',
      browserNotifications: Boolean(s.browserNotifications),
    };
    summary.hasSettings = true;
  }

  if (isPlainObject(rawParsed.playerStats)) {
    const ps = rawParsed.playerStats;
    const rawName = cleanText(ps.playerName, 24).replace(/[<>&"']/g, '');
    const bestScores: Record<GameType, number> = {
      quiz: 0,
      daily: 0,
      memory: 0,
      math: 0,
      word: 0,
      pattern: 0,
    };
    if (isPlainObject(ps.bestScores)) {
      for (const g of VALID_GAMES) {
        const val = ps.bestScores[g];
        if (typeof val === 'number' && Number.isFinite(val)) {
          bestScores[g] = Math.min(5000, Math.max(0, Math.round(val)));
        }
      }
    }

    const recentHistory: PlayerStats['recentHistory'] = [];
    if (Array.isArray(ps.recentHistory)) {
      for (let i = 0; i < Math.min(ps.recentHistory.length, 25); i++) {
        const item = ps.recentHistory[i];
        if (
          isPlainObject(item) &&
          VALID_GAME_SET.has(item.game as GameType) &&
          typeof item.score === 'number' &&
          Number.isFinite(item.score)
        ) {
          recentHistory.push({
            id: safeId(item.id, 'hist', i),
            game: item.game as GameType,
            score: Math.min(5000, Math.max(0, Math.round(item.score))),
            accuracy:
              typeof item.accuracy === 'number' && Number.isFinite(item.accuracy)
                ? Math.min(100, Math.max(0, Math.round(item.accuracy)))
                : 0,
            date: safeIso(item.date),
          });
        }
      }
    }

    data.playerStats = {
      playerName: rawName.length >= 2 ? rawName : 'Aarav',
      totalXp:
        typeof ps.totalXp === 'number' && Number.isFinite(ps.totalXp)
          ? Math.min(10_000_000, Math.max(0, Math.round(ps.totalXp)))
          : 0,
      gamesPlayed:
        typeof ps.gamesPlayed === 'number' && Number.isFinite(ps.gamesPlayed)
          ? Math.min(100_000, Math.max(0, Math.round(ps.gamesPlayed)))
          : 0,
      dailyStreak:
        typeof ps.dailyStreak === 'number' && Number.isFinite(ps.dailyStreak)
          ? Math.min(10_000, Math.max(0, Math.round(ps.dailyStreak)))
          : 0,
      lastDailyDate:
        typeof ps.lastDailyDate === 'string' && DATE_RE.test(ps.lastDailyDate)
          ? ps.lastDailyDate
          : null,
      bestScores,
      recentHistory,
    };
    summary.hasPlayerStats = true;
  }

  if (Array.isArray(rawParsed.tasks)) {
    const tasks: TaskItem[] = [];
    for (let i = 0; i < Math.min(rawParsed.tasks.length, 500); i++) {
      const item = rawParsed.tasks[i];
      if (!isPlainObject(item)) continue;
      const title = cleanText(item.title, 160);
      if (!title) continue;
      tasks.push({
        id: safeId(item.id, 'tsk', i),
        title,
        priority: VALID_TASK_PRIORITIES.has(item.priority as TaskPriority)
          ? (item.priority as TaskPriority)
          : 'medium',
        category: VALID_TASK_CATEGORIES.has(item.category as TaskCategory)
          ? (item.category as TaskCategory)
          : 'personal',
        dueDate:
          typeof item.dueDate === 'string' && DATE_RE.test(item.dueDate)
            ? item.dueDate
            : new Date().toISOString().slice(0, 10),
        completed: Boolean(item.completed),
        createdAt: safeIso(item.createdAt),
      });
    }
    data.tasks = tasks;
    summary.tasks = tasks.length;
  }

  if (Array.isArray(rawParsed.habits)) {
    const habits: HabitItem[] = [];
    for (let i = 0; i < Math.min(rawParsed.habits.length, 100); i++) {
      const item = rawParsed.habits[i];
      if (!isPlainObject(item)) continue;
      const name = cleanText(item.name, 120);
      if (!name) continue;
      const completedDates = Array.isArray(item.completedDates)
        ? Array.from(
            new Set(
              item.completedDates
                .filter((d): d is string => typeof d === 'string' && DATE_RE.test(d))
                .slice(-366)
            )
          )
        : [];
      habits.push({
        id: safeId(item.id, 'hab', i),
        name,
        targetDaysPerWeek:
          typeof item.targetDaysPerWeek === 'number' && Number.isFinite(item.targetDaysPerWeek)
            ? Math.min(7, Math.max(1, Math.round(item.targetDaysPerWeek)))
            : 5,
        completedDates,
        createdAt: safeIso(item.createdAt),
      });
    }
    data.habits = habits;
    summary.habits = habits.length;
  }

  if (Array.isArray(rawParsed.expenses)) {
    const expenses: ExpenseItem[] = [];
    for (let i = 0; i < Math.min(rawParsed.expenses.length, 2000); i++) {
      const item = rawParsed.expenses[i];
      if (!isPlainObject(item)) continue;
      if (typeof item.amount !== 'number' || !Number.isFinite(item.amount) || item.amount <= 0) {
        continue;
      }
      const roundedAmount = Math.min(100_000_000, Math.round(item.amount * 100) / 100);
      if (roundedAmount <= 0) continue;
      expenses.push({
        id: safeId(item.id, 'exp', i),
        type: item.type === 'income' ? 'income' : 'expense',
        amount: roundedAmount,
        category: VALID_EXPENSE_CATEGORIES.has(item.category as ExpenseCategory)
          ? (item.category as ExpenseCategory)
          : 'other',
        note: cleanText(item.note, 200) || 'Entry',
        date:
          typeof item.date === 'string' && DATE_RE.test(item.date)
            ? item.date
            : new Date().toISOString().slice(0, 10),
        createdAt: safeIso(item.createdAt),
      });
    }
    data.expenses = expenses;
    summary.expenses = expenses.length;
  }

  if (Array.isArray(rawParsed.notes)) {
    const notes: NoteItem[] = [];
    for (let i = 0; i < Math.min(rawParsed.notes.length, 500); i++) {
      const item = rawParsed.notes[i];
      if (!isPlainObject(item)) continue;
      const title = cleanText(item.title, 120);
      const content = cleanText(item.content, 8000);
      if (!title && !content) continue;
      notes.push({
        id: safeId(item.id, 'not', i),
        title: title || content.slice(0, 32),
        content,
        category: VALID_NOTE_CATEGORIES.has(item.category as NoteCategory)
          ? (item.category as NoteCategory)
          : 'quick',
        pinned: Boolean(item.pinned),
        updatedAt: safeIso(item.updatedAt),
      });
    }
    data.notes = notes;
    summary.notes = notes.length;
  }

  if (Array.isArray(rawParsed.reminders)) {
    const reminders: ReminderItem[] = [];
    for (let i = 0; i < Math.min(rawParsed.reminders.length, 200); i++) {
      const item = rawParsed.reminders[i];
      if (!isPlainObject(item)) continue;
      const title = cleanText(item.title, 140);
      if (!title || typeof item.dateTime !== 'string' || !DATETIME_RE.test(item.dateTime)) continue;
      const slicedDt = item.dateTime.slice(0, 16);
      if (Number.isNaN(Date.parse(slicedDt))) continue;
      reminders.push({
        id: safeId(item.id, 'rem', i),
        title,
        dateTime: slicedDt,
        repeat: VALID_REPEATS.has(item.repeat as ReminderRepeat)
          ? (item.repeat as ReminderRepeat)
          : 'once',
        active: item.active !== false,
      });
    }
    data.reminders = reminders;
    summary.reminders = reminders.length;
  }

  if (Array.isArray(rawParsed.aiThreads)) {
    const threads: ChatThread[] = [];
    for (let i = 0; i < Math.min(rawParsed.aiThreads.length, 30); i++) {
      const th = rawParsed.aiThreads[i];
      if (!isPlainObject(th)) continue;
      const messages: ChatMessage[] = [];
      if (Array.isArray(th.messages)) {
        for (let j = 0; j < Math.min(th.messages.length, 60); j++) {
          const msg = th.messages[j];
          if (!isPlainObject(msg)) continue;
          const role = msg.role === 'assistant' ? 'assistant' : msg.role === 'user' ? 'user' : null;
          if (!role) continue;
          const text = cleanText(msg.text, 8000);
          if (!text) continue;
          messages.push({
            id: safeId(msg.id, 'msg', j),
            role,
            text,
            timestamp: safeIso(msg.timestamp),
          });
        }
      }
      threads.push({
        id: safeId(th.id, 'th', i),
        title: cleanText(th.title, 120) || 'Conversation',
        mode: VALID_AI_MODES.has(th.mode as AIMode) ? (th.mode as AIMode) : 'chat',
        updatedAt: safeIso(th.updatedAt),
        messages,
      });
    }
    data.aiThreads = threads;
    summary.aiThreads = threads.length;
  }

  return { ok: true, data, summary };
}
