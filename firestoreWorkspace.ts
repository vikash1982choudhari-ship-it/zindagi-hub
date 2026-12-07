import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  AppSettings,
  ChatMessage,
  ChatThread,
  ExpenseItem,
  GameType,
  HabitItem,
  Language,
  LeaderboardEntry,
  NoteItem,
  PlayerStats,
  ReminderItem,
  TaskItem,
  WorkspaceSnapshot,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

const DEFAULT_BEST_SCORES: Record<GameType, number> = {
  quiz: 0,
  daily: 0,
  memory: 0,
  math: 0,
  word: 0,
  pattern: 0,
};

const GAME_MAX_SCORES: Record<GameType, number> = {
  quiz: 3500,
  daily: 600,
  memory: 5000,
  math: 3000,
  word: 300,
  pattern: 400,
};

export function toSafeFirestoreId(rawId: unknown, prefix: string): string {
  const cleaned =
    typeof rawId === 'string'
      ? rawId
          .trim()
          .replace(/[^a-zA-Z0-9_-]/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 120)
      : '';
  if (cleaned) return cleaned;
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

function clampInt(val: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeBestScores(raw: Partial<Record<GameType, number>> | undefined): Record<GameType, number> {
  return {
    quiz: clampInt(raw?.quiz, 0, 5000, 0),
    daily: clampInt(raw?.daily, 0, 5000, 0),
    memory: clampInt(raw?.memory, 0, 5000, 0),
    math: clampInt(raw?.math, 0, 5000, 0),
    word: clampInt(raw?.word, 0, 5000, 0),
    pattern: clampInt(raw?.pattern, 0, 5000, 0),
  };
}

function sanitizeRecentHistory(
  raw: PlayerStats['recentHistory'] | undefined
): PlayerStats['recentHistory'] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 25).map((item, idx) => ({
    id: String(item.id || `hist-${idx}`).slice(0, 64),
    game: (['quiz', 'daily', 'memory', 'math', 'word', 'pattern'].includes(item.game)
      ? item.game
      : 'quiz') as GameType,
    score: clampInt(item.score, 0, 5000, 0),
    accuracy: clampInt(item.accuracy, 0, 100, 0),
    date: typeof item.date === 'string' ? item.date.slice(0, 40) : new Date().toISOString(),
  }));
}

function sanitizeMessages(messages: ChatMessage[] | undefined): Array<Record<string, string>> {
  if (!Array.isArray(messages)) return [];
  return messages
    .slice(-60)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string')
    .map((m, idx) => {
      const out: Record<string, string> = {
        id: toSafeFirestoreId(m.id, `msg-${idx}`),
        role: m.role,
        text: m.text.slice(0, 12000),
        timestamp: typeof m.timestamp === 'string' ? m.timestamp.slice(0, 40) : new Date().toISOString(),
      };
      if (typeof m.errorCode === 'string' && m.errorCode.trim()) {
        out.errorCode = m.errorCode.trim().slice(0, 40);
      }
      return out;
    });
}

function formatDateStr(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : fallback;
}

function formatDateTimeStr(raw: unknown): string {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw)) {
    return raw.slice(0, 16);
  }
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function isoFromField(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function ensureUserProfileDoc(
  uid: string,
  displayName: string,
  seedSettings?: AppSettings,
  seedStats?: PlayerStats
): Promise<{ settings: AppSettings; playerStats: PlayerStats; existed: boolean }> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        existed: true,
        settings: {
          language: data.language === 'hi' ? 'hi' : 'en',
          currency: (['INR', 'USD', 'EUR', 'GBP'].includes(data.currency) ? data.currency : 'INR') as AppSettings['currency'],
          browserNotifications: Boolean(data.browserNotifications),
        },
        playerStats: {
          playerName: typeof data.playerName === 'string' && data.playerName.trim() ? data.playerName : displayName.slice(0, 24) || 'Aarav',
          totalXp: clampInt(data.totalXp, 0, 10000000, 0),
          gamesPlayed: clampInt(data.gamesPlayed, 0, 1000000, 0),
          dailyStreak: clampInt(data.dailyStreak, 0, 10000, 0),
          lastDailyDate: typeof data.lastDailyDate === 'string' ? data.lastDailyDate : null,
          bestScores: sanitizeBestScores(data.bestScores as Record<GameType, number> | undefined),
          recentHistory: sanitizeRecentHistory(data.recentHistory as PlayerStats['recentHistory'] | undefined),
        },
      };
    }

    const cleanName = (displayName || seedStats?.playerName || 'Aarav').trim().slice(0, 24) || 'Aarav';
    const settings: AppSettings = {
      language: seedSettings?.language === 'hi' ? 'hi' : 'en',
      currency: seedSettings?.currency && ['INR', 'USD', 'EUR', 'GBP'].includes(seedSettings.currency)
        ? seedSettings.currency
        : 'INR',
      browserNotifications: Boolean(seedSettings?.browserNotifications),
    };
    const playerStats: PlayerStats = {
      playerName: (seedStats?.playerName || cleanName).trim().slice(0, 24) || 'Aarav',
      totalXp: clampInt(seedStats?.totalXp, 0, 10000000, 0),
      gamesPlayed: clampInt(seedStats?.gamesPlayed, 0, 1000000, 0),
      dailyStreak: clampInt(seedStats?.dailyStreak, 0, 10000, 0),
      lastDailyDate: seedStats?.lastDailyDate && /^\d{4}-\d{2}-\d{2}$/.test(seedStats.lastDailyDate) ? seedStats.lastDailyDate : null,
      bestScores: sanitizeBestScores(seedStats?.bestScores),
      recentHistory: sanitizeRecentHistory(seedStats?.recentHistory),
    };

    await setDoc(ref, {
      uid,
      displayName: cleanName,
      language: settings.language,
      currency: settings.currency,
      browserNotifications: settings.browserNotifications,
      playerName: playerStats.playerName,
      totalXp: playerStats.totalXp,
      gamesPlayed: playerStats.gamesPlayed,
      dailyStreak: playerStats.dailyStreak,
      lastDailyDate: playerStats.lastDailyDate,
      bestScores: playerStats.bestScores,
      recentHistory: playerStats.recentHistory,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return { existed: false, settings, playerStats };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchUserWorkspaceOnce(
  uid: string,
  displayName: string
): Promise<WorkspaceSnapshot> {
  const { settings, playerStats } = await ensureUserProfileDoc(uid, displayName);
  const today = new Date().toISOString().slice(0, 10);

  const readSubcollection = async <T>(
    sub: string,
    mapper: (id: string, data: Record<string, unknown>) => T
  ): Promise<T[]> => {
    const colPath = `users/${uid}/${sub}`;
    try {
      const q = query(collection(db, 'users', uid, sub), where('userId', '==', uid));
      const snap = await getDocs(q);
      return snap.docs.map((d) => mapper(d.id, d.data() as Record<string, unknown>));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  };

  const [tasks, habits, expenses, notes, reminders, aiThreads] = await Promise.all([
    readSubcollection('tasks', (id, d) => ({
      id,
      title: String(d.title || ''),
      priority: (['high', 'medium', 'low'].includes(String(d.priority)) ? d.priority : 'medium') as TaskItem['priority'],
      category: (['work', 'personal', 'health', 'study'].includes(String(d.category)) ? d.category : 'personal') as TaskItem['category'],
      dueDate: formatDateStr(d.dueDate, today),
      completed: Boolean(d.completed),
      createdAt: typeof d.clientCreatedAt === 'string' ? d.clientCreatedAt : isoFromField(d.createdAt),
    })),
    readSubcollection('habits', (id, d) => ({
      id,
      name: String(d.name || ''),
      targetDaysPerWeek: clampInt(d.targetDaysPerWeek, 1, 7, 5),
      completedDates: Array.isArray(d.completedDates) ? d.completedDates.map(String) : [],
      createdAt: typeof d.clientCreatedAt === 'string' ? d.clientCreatedAt : isoFromField(d.createdAt),
    })),
    readSubcollection('expenses', (id, d) => ({
      id,
      type: (d.type === 'income' ? 'income' : 'expense') as ExpenseItem['type'],
      amount: typeof d.amount === 'number' ? d.amount : 0,
      category: (['food', 'transport', 'bills', 'shopping', 'health', 'salary', 'other'].includes(String(d.category))
        ? d.category
        : 'other') as ExpenseItem['category'],
      note: String(d.note || ''),
      date: formatDateStr(d.date, today),
      createdAt: typeof d.clientCreatedAt === 'string' ? d.clientCreatedAt : isoFromField(d.createdAt),
    })),
    readSubcollection('notes', (id, d) => ({
      id,
      title: String(d.title || ''),
      content: String(d.content || ''),
      category: (['idea', 'journal', 'study', 'quick'].includes(String(d.category)) ? d.category : 'quick') as NoteItem['category'],
      pinned: Boolean(d.pinned),
      updatedAt: typeof d.clientUpdatedAt === 'string' ? d.clientUpdatedAt : isoFromField(d.updatedAt),
    })),
    readSubcollection('reminders', (id, d) => ({
      id,
      title: String(d.title || ''),
      dateTime: formatDateTimeStr(d.dateTime),
      repeat: (['once', 'daily', 'weekly'].includes(String(d.repeat)) ? d.repeat : 'once') as ReminderItem['repeat'],
      active: Boolean(d.active),
    })),
    readSubcollection('aiThreads', (id, d) => ({
      id,
      title: String(d.title || 'New Chat'),
      mode: (['chat', 'writer', 'translator', 'study', 'planner'].includes(String(d.mode)) ? d.mode : 'chat') as ChatThread['mode'],
      updatedAt: typeof d.clientUpdatedAt === 'string' ? d.clientUpdatedAt : isoFromField(d.updatedAt),
      messages: Array.isArray(d.messages) ? (d.messages as ChatMessage[]) : [],
    })),
  ]);

  tasks.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  expenses.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  notes.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  reminders.sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  aiThreads.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return { settings, playerStats, tasks, habits, expenses, notes, reminders, aiThreads };
}

export function subscribeToUserWorkspace(
  uid: string,
  callbacks: {
    onProfile: (settings: AppSettings, playerStats: PlayerStats) => void;
    onTasks: (tasks: TaskItem[]) => void;
    onHabits: (habits: HabitItem[]) => void;
    onExpenses: (expenses: ExpenseItem[]) => void;
    onNotes: (notes: NoteItem[]) => void;
    onReminders: (reminders: ReminderItem[]) => void;
    onAiThreads: (threads: ChatThread[]) => void;
    onError: (err: unknown) => void;
  }
): () => void {
  const unsubs: Unsubscribe[] = [];
  const today = new Date().toISOString().slice(0, 10);

  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        callbacks.onProfile(
          {
            language: data.language === 'hi' ? 'hi' : 'en',
            currency: (['INR', 'USD', 'EUR', 'GBP'].includes(data.currency) ? data.currency : 'INR') as AppSettings['currency'],
            browserNotifications: Boolean(data.browserNotifications),
          },
          {
            playerName: typeof data.playerName === 'string' && data.playerName.trim() ? data.playerName : 'Aarav',
            totalXp: clampInt(data.totalXp, 0, 10000000, 0),
            gamesPlayed: clampInt(data.gamesPlayed, 0, 1000000, 0),
            dailyStreak: clampInt(data.dailyStreak, 0, 10000, 0),
            lastDailyDate: typeof data.lastDailyDate === 'string' ? data.lastDailyDate : null,
            bestScores: sanitizeBestScores(data.bestScores as Record<GameType, number> | undefined),
            recentHistory: sanitizeRecentHistory(data.recentHistory as PlayerStats['recentHistory'] | undefined),
          }
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        } catch (wrapped) {
          callbacks.onError(wrapped);
        }
      }
    )
  );

  const watchSub = (sub: string, onSnap: (docs: Array<{ id: string; data: Record<string, unknown> }>) => void) => {
    const colPath = `users/${uid}/${sub}`;
    const q = query(collection(db, 'users', uid, sub), where('userId', '==', uid));
    unsubs.push(
      onSnapshot(
        q,
        (snap) => {
          onSnap(snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> })));
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, colPath);
          } catch (wrapped) {
            callbacks.onError(wrapped);
          }
        }
      )
    );
  };

  watchSub('tasks', (rows) => {
    const items: TaskItem[] = rows
      .map(({ id, data: d }) => ({
        id,
        title: String(d.title || ''),
        priority: (['high', 'medium', 'low'].includes(String(d.priority)) ? d.priority : 'medium') as TaskItem['priority'],
        category: (['work', 'personal', 'health', 'study'].includes(String(d.category)) ? d.category : 'personal') as TaskItem['category'],
        dueDate: formatDateStr(d.dueDate, today),
        completed: Boolean(d.completed),
        createdAt: typeof d.clientCreatedAt === 'string' ? d.clientCreatedAt : isoFromField(d.createdAt),
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    callbacks.onTasks(items);
  });

  watchSub('habits', (rows) => {
    const items: HabitItem[] = rows
      .map(({ id, data: d }) => ({
        id,
        name: String(d.name || ''),
        targetDaysPerWeek: clampInt(d.targetDaysPerWeek, 1, 7, 5),
        completedDates: Array.isArray(d.completedDates) ? d.completedDates.map(String) : [],
        createdAt: typeof d.clientCreatedAt === 'string' ? d.clientCreatedAt : isoFromField(d.createdAt),
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    callbacks.onHabits(items);
  });

  watchSub('expenses', (rows) => {
    const items: ExpenseItem[] = rows
      .map(({ id, data: d }) => ({
        id,
        type: (d.type === 'income' ? 'income' : 'expense') as ExpenseItem['type'],
        amount: typeof d.amount === 'number' ? d.amount : 0,
        category: (['food', 'transport', 'bills', 'shopping', 'health', 'salary', 'other'].includes(String(d.category))
          ? d.category
          : 'other') as ExpenseItem['category'],
        note: String(d.note || ''),
        date: formatDateStr(d.date, today),
        createdAt: typeof d.clientCreatedAt === 'string' ? d.clientCreatedAt : isoFromField(d.createdAt),
      }))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
    callbacks.onExpenses(items);
  });

  watchSub('notes', (rows) => {
    const items: NoteItem[] = rows
      .map(({ id, data: d }) => ({
        id,
        title: String(d.title || ''),
        content: String(d.content || ''),
        category: (['idea', 'journal', 'study', 'quick'].includes(String(d.category)) ? d.category : 'quick') as NoteItem['category'],
        pinned: Boolean(d.pinned),
        updatedAt: typeof d.clientUpdatedAt === 'string' ? d.clientUpdatedAt : isoFromField(d.updatedAt),
      }))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
    callbacks.onNotes(items);
  });

  watchSub('reminders', (rows) => {
    const items: ReminderItem[] = rows
      .map(({ id, data: d }) => ({
        id,
        title: String(d.title || ''),
        dateTime: formatDateTimeStr(d.dateTime),
        repeat: (['once', 'daily', 'weekly'].includes(String(d.repeat)) ? d.repeat : 'once') as ReminderItem['repeat'],
        active: Boolean(d.active),
      }))
      .sort((a, b) => a.dateTime.localeCompare(b.dateTime));
    callbacks.onReminders(items);
  });

  watchSub('aiThreads', (rows) => {
    const items: ChatThread[] = rows
      .map(({ id, data: d }) => ({
        id,
        title: String(d.title || 'New Chat'),
        mode: (['chat', 'writer', 'translator', 'study', 'planner'].includes(String(d.mode)) ? d.mode : 'chat') as ChatThread['mode'],
        updatedAt: typeof d.clientUpdatedAt === 'string' ? d.clientUpdatedAt : isoFromField(d.updatedAt),
        messages: Array.isArray(d.messages) ? (d.messages as ChatMessage[]) : [],
      }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    callbacks.onAiThreads(items);
  });

  return () => {
    for (const unsub of unsubs) unsub();
  };
}

export async function updateFirestorePreferences(uid: string, patch: Partial<AppSettings>): Promise<void> {
  const path = `users/${uid}`;
  const updatePayload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.language !== undefined) updatePayload.language = patch.language === 'hi' ? 'hi' : 'en';
  if (patch.currency !== undefined) {
    updatePayload.currency = ['INR', 'USD', 'EUR', 'GBP'].includes(patch.currency) ? patch.currency : 'INR';
  }
  if (patch.browserNotifications !== undefined) {
    updatePayload.browserNotifications = Boolean(patch.browserNotifications);
  }
  try {
    await updateDoc(doc(db, 'users', uid), updatePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateFirestorePlayerStats(uid: string, stats: PlayerStats): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      playerName: (stats.playerName || 'Aarav').trim().slice(0, 24) || 'Aarav',
      totalXp: clampInt(stats.totalXp, 0, 10000000, 0),
      gamesPlayed: clampInt(stats.gamesPlayed, 0, 1000000, 0),
      dailyStreak: clampInt(stats.dailyStreak, 0, 10000, 0),
      lastDailyDate: stats.lastDailyDate && /^\d{4}-\d{2}-\d{2}$/.test(stats.lastDailyDate) ? stats.lastDailyDate : null,
      bestScores: sanitizeBestScores(stats.bestScores),
      recentHistory: sanitizeRecentHistory(stats.recentHistory),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

function buildTaskCreatePayload(uid: string, task: TaskItem) {
  const id = toSafeFirestoreId(task.id, 'tsk');
  return {
    id,
    data: {
      userId: uid,
      id,
      title: task.title.trim().slice(0, 160) || 'Task',
      priority: (['high', 'medium', 'low'].includes(task.priority) ? task.priority : 'medium'),
      category: (['work', 'personal', 'health', 'study'].includes(task.category) ? task.category : 'personal'),
      dueDate: formatDateStr(task.dueDate, new Date().toISOString().slice(0, 10)),
      completed: Boolean(task.completed),
      clientCreatedAt: (task.createdAt || new Date().toISOString()).slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
  };
}

export async function createFirestoreTask(uid: string, task: TaskItem): Promise<void> {
  const { id, data } = buildTaskCreatePayload(uid, task);
  const path = `users/${uid}/tasks/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'tasks', id), data);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createFirestoreTasksBulk(uid: string, tasks: TaskItem[]): Promise<void> {
  const path = `users/${uid}/tasks`;
  try {
    const batch = writeBatch(db);
    for (const task of tasks.slice(0, 20)) {
      const { id, data } = buildTaskCreatePayload(uid, task);
      batch.set(doc(db, 'users', uid, 'tasks', id), data);
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateFirestoreTask(uid: string, task: TaskItem): Promise<void> {
  const id = toSafeFirestoreId(task.id, 'tsk');
  const path = `users/${uid}/tasks/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', id), {
      title: task.title.trim().slice(0, 160) || 'Task',
      priority: (['high', 'medium', 'low'].includes(task.priority) ? task.priority : 'medium'),
      category: (['work', 'personal', 'health', 'study'].includes(task.category) ? task.category : 'personal'),
      dueDate: formatDateStr(task.dueDate, new Date().toISOString().slice(0, 10)),
      completed: Boolean(task.completed),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteFirestoreDoc(uid: string, sub: string, rawId: string): Promise<void> {
  const id = toSafeFirestoreId(rawId, sub);
  const path = `users/${uid}/${sub}/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, sub, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createFirestoreHabit(uid: string, habit: HabitItem): Promise<void> {
  const id = toSafeFirestoreId(habit.id, 'hab');
  const path = `users/${uid}/habits/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'habits', id), {
      userId: uid,
      id,
      name: habit.name.trim().slice(0, 120) || 'Habit',
      targetDaysPerWeek: clampInt(habit.targetDaysPerWeek, 1, 7, 5),
      completedDates: (habit.completedDates || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-366),
      clientCreatedAt: (habit.createdAt || new Date().toISOString()).slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateFirestoreHabit(uid: string, habit: HabitItem): Promise<void> {
  const id = toSafeFirestoreId(habit.id, 'hab');
  const path = `users/${uid}/habits/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'habits', id), {
      name: habit.name.trim().slice(0, 120) || 'Habit',
      targetDaysPerWeek: clampInt(habit.targetDaysPerWeek, 1, 7, 5),
      completedDates: (habit.completedDates || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-366),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createFirestoreExpense(uid: string, expense: ExpenseItem): Promise<void> {
  const id = toSafeFirestoreId(expense.id, 'exp');
  const path = `users/${uid}/expenses/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'expenses', id), {
      userId: uid,
      id,
      type: expense.type === 'income' ? 'income' : 'expense',
      amount: Math.max(0.01, Math.min(1000000000, Number(expense.amount) || 1)),
      category: ['food', 'transport', 'bills', 'shopping', 'health', 'salary', 'other'].includes(expense.category)
        ? expense.category
        : 'other',
      note: (expense.note || '').trim().slice(0, 200),
      date: formatDateStr(expense.date, new Date().toISOString().slice(0, 10)),
      clientCreatedAt: (expense.createdAt || new Date().toISOString()).slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateFirestoreExpense(uid: string, expense: ExpenseItem): Promise<void> {
  const id = toSafeFirestoreId(expense.id, 'exp');
  const path = `users/${uid}/expenses/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'expenses', id), {
      type: expense.type === 'income' ? 'income' : 'expense',
      amount: Math.max(0.01, Math.min(1000000000, Number(expense.amount) || 1)),
      category: ['food', 'transport', 'bills', 'shopping', 'health', 'salary', 'other'].includes(expense.category)
        ? expense.category
        : 'other',
      note: (expense.note || '').trim().slice(0, 200),
      date: formatDateStr(expense.date, new Date().toISOString().slice(0, 10)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createFirestoreNote(uid: string, note: NoteItem): Promise<void> {
  const id = toSafeFirestoreId(note.id, 'note');
  const path = `users/${uid}/notes/${id}`;
  try {
    const title = (note.title || '').trim().slice(0, 120);
    const content = (note.content || '').trim().slice(0, 8000);
    await setDoc(doc(db, 'users', uid, 'notes', id), {
      userId: uid,
      id,
      title: title || (content ? '' : 'Note'),
      content,
      category: ['idea', 'journal', 'study', 'quick'].includes(note.category) ? note.category : 'quick',
      pinned: Boolean(note.pinned),
      clientUpdatedAt: (note.updatedAt || new Date().toISOString()).slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateFirestoreNote(uid: string, note: NoteItem): Promise<void> {
  const id = toSafeFirestoreId(note.id, 'note');
  const path = `users/${uid}/notes/${id}`;
  try {
    const title = (note.title || '').trim().slice(0, 120);
    const content = (note.content || '').trim().slice(0, 8000);
    await updateDoc(doc(db, 'users', uid, 'notes', id), {
      title: title || (content ? '' : 'Note'),
      content,
      category: ['idea', 'journal', 'study', 'quick'].includes(note.category) ? note.category : 'quick',
      pinned: Boolean(note.pinned),
      clientUpdatedAt: (note.updatedAt || new Date().toISOString()).slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createFirestoreReminder(uid: string, reminder: ReminderItem): Promise<void> {
  const id = toSafeFirestoreId(reminder.id, 'rem');
  const path = `users/${uid}/reminders/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'reminders', id), {
      userId: uid,
      id,
      title: reminder.title.trim().slice(0, 140) || 'Reminder',
      dateTime: formatDateTimeStr(reminder.dateTime),
      repeat: ['once', 'daily', 'weekly'].includes(reminder.repeat) ? reminder.repeat : 'once',
      active: Boolean(reminder.active),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateFirestoreReminder(uid: string, reminder: ReminderItem): Promise<void> {
  const id = toSafeFirestoreId(reminder.id, 'rem');
  const path = `users/${uid}/reminders/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'reminders', id), {
      title: reminder.title.trim().slice(0, 140) || 'Reminder',
      dateTime: formatDateTimeStr(reminder.dateTime),
      repeat: ['once', 'daily', 'weekly'].includes(reminder.repeat) ? reminder.repeat : 'once',
      active: Boolean(reminder.active),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function upsertFirestoreAiThread(uid: string, thread: ChatThread): Promise<void> {
  const id = toSafeFirestoreId(thread.id, 'thr');
  const path = `users/${uid}/aiThreads/${id}`;
  const ref = doc(db, 'users', uid, 'aiThreads', id);
  try {
    const snap = await getDoc(ref);
    const title = (thread.title || 'New Chat').trim().slice(0, 120) || 'New Chat';
    const mode = ['chat', 'writer', 'translator', 'study', 'planner'].includes(thread.mode) ? thread.mode : 'chat';
    const messages = sanitizeMessages(thread.messages);
    const clientUpdatedAt = (thread.updatedAt || new Date().toISOString()).slice(0, 40);

    if (snap.exists()) {
      await updateDoc(ref, {
        title,
        mode,
        messages,
        clientUpdatedAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        id,
        title,
        mode,
        messages,
        clientUpdatedAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

async function commitBatchedOps(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>
): Promise<void> {
  const CHUNK = 400;
  for (let i = 0; i < ops.length; i += CHUNK) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + CHUNK)) {
      op(batch);
    }
    await batch.commit();
  }
}

export async function migrateGuestWorkspaceToFirestore(
  uid: string,
  displayName: string,
  payload: Partial<WorkspaceSnapshot>
): Promise<{ verified: boolean; workspace: WorkspaceSnapshot }> {
  const existingWs = await fetchUserWorkspaceOnce(uid, displayName);

  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  const existingTaskIds = new Set(existingWs.tasks.map((x) => x.id));
  const existingHabitIds = new Set(existingWs.habits.map((x) => x.id));
  const existingExpenseIds = new Set(existingWs.expenses.map((x) => x.id));
  const existingNoteIds = new Set(existingWs.notes.map((x) => x.id));
  const existingReminderIds = new Set(existingWs.reminders.map((x) => x.id));
  const existingThreadIds = new Set(existingWs.aiThreads.map((x) => x.id));

  for (const task of payload.tasks || []) {
    const id = toSafeFirestoreId(task.id, 'tsk');
    if (existingTaskIds.has(id)) continue;
    const { data } = buildTaskCreatePayload(uid, { ...task, id });
    ops.push((b) => b.set(doc(db, 'users', uid, 'tasks', id), data));
  }
  for (const habit of payload.habits || []) {
    const id = toSafeFirestoreId(habit.id, 'hab');
    if (existingHabitIds.has(id)) continue;
    ops.push((b) =>
      b.set(doc(db, 'users', uid, 'habits', id), {
        userId: uid,
        id,
        name: habit.name.trim().slice(0, 120) || 'Habit',
        targetDaysPerWeek: clampInt(habit.targetDaysPerWeek, 1, 7, 5),
        completedDates: (habit.completedDates || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-366),
        clientCreatedAt: (habit.createdAt || new Date().toISOString()).slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }
  for (const exp of payload.expenses || []) {
    const id = toSafeFirestoreId(exp.id, 'exp');
    if (existingExpenseIds.has(id)) continue;
    ops.push((b) =>
      b.set(doc(db, 'users', uid, 'expenses', id), {
        userId: uid,
        id,
        type: exp.type === 'income' ? 'income' : 'expense',
        amount: Math.max(0.01, Math.min(1000000000, Number(exp.amount) || 1)),
        category: ['food', 'transport', 'bills', 'shopping', 'health', 'salary', 'other'].includes(exp.category)
          ? exp.category
          : 'other',
        note: (exp.note || '').trim().slice(0, 200),
        date: formatDateStr(exp.date, new Date().toISOString().slice(0, 10)),
        clientCreatedAt: (exp.createdAt || new Date().toISOString()).slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }
  for (const note of payload.notes || []) {
    const id = toSafeFirestoreId(note.id, 'note');
    if (existingNoteIds.has(id)) continue;
    const title = (note.title || '').trim().slice(0, 120);
    const content = (note.content || '').trim().slice(0, 8000);
    ops.push((b) =>
      b.set(doc(db, 'users', uid, 'notes', id), {
        userId: uid,
        id,
        title: title || (content ? '' : 'Note'),
        content,
        category: ['idea', 'journal', 'study', 'quick'].includes(note.category) ? note.category : 'quick',
        pinned: Boolean(note.pinned),
        clientUpdatedAt: (note.updatedAt || new Date().toISOString()).slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }
  for (const rem of payload.reminders || []) {
    const id = toSafeFirestoreId(rem.id, 'rem');
    if (existingReminderIds.has(id)) continue;
    ops.push((b) =>
      b.set(doc(db, 'users', uid, 'reminders', id), {
        userId: uid,
        id,
        title: rem.title.trim().slice(0, 140) || 'Reminder',
        dateTime: formatDateTimeStr(rem.dateTime),
        repeat: ['once', 'daily', 'weekly'].includes(rem.repeat) ? rem.repeat : 'once',
        active: Boolean(rem.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }
  for (const th of payload.aiThreads || []) {
    const id = toSafeFirestoreId(th.id, 'thr');
    if (existingThreadIds.has(id)) continue;
    ops.push((b) =>
      b.set(doc(db, 'users', uid, 'aiThreads', id), {
        userId: uid,
        id,
        title: (th.title || 'New Chat').trim().slice(0, 120) || 'New Chat',
        mode: ['chat', 'writer', 'translator', 'study', 'planner'].includes(th.mode) ? th.mode : 'chat',
        messages: sanitizeMessages(th.messages),
        clientUpdatedAt: (th.updatedAt || new Date().toISOString()).slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }

  try {
    if (ops.length > 0) {
      await commitBatchedOps(ops);
    }

    if (payload.playerStats && payload.playerStats.gamesPlayed > 0) {
      const mergedStats: PlayerStats = {
        playerName: existingWs.playerStats.playerName || payload.playerStats.playerName || displayName.slice(0, 24) || 'Aarav',
        totalXp: Math.min(10000000, existingWs.playerStats.totalXp + clampInt(payload.playerStats.totalXp, 0, 10000000, 0)),
        gamesPlayed: Math.min(1000000, existingWs.playerStats.gamesPlayed + clampInt(payload.playerStats.gamesPlayed, 0, 1000000, 0)),
        dailyStreak: Math.max(existingWs.playerStats.dailyStreak, clampInt(payload.playerStats.dailyStreak, 0, 10000, 0)),
        lastDailyDate: existingWs.playerStats.lastDailyDate || payload.playerStats.lastDailyDate || null,
        bestScores: {
          quiz: Math.max(existingWs.playerStats.bestScores.quiz, payload.playerStats.bestScores?.quiz || 0),
          daily: Math.max(existingWs.playerStats.bestScores.daily, payload.playerStats.bestScores?.daily || 0),
          memory: Math.max(existingWs.playerStats.bestScores.memory, payload.playerStats.bestScores?.memory || 0),
          math: Math.max(existingWs.playerStats.bestScores.math, payload.playerStats.bestScores?.math || 0),
          word: Math.max(existingWs.playerStats.bestScores.word, payload.playerStats.bestScores?.word || 0),
          pattern: Math.max(existingWs.playerStats.bestScores.pattern, payload.playerStats.bestScores?.pattern || 0),
        },
        recentHistory: sanitizeRecentHistory([
          ...existingWs.playerStats.recentHistory,
          ...(payload.playerStats.recentHistory || []),
        ]),
      };
      await updateFirestorePlayerStats(uid, mergedStats);
    }

    const serverCheck = await getDocFromServer(doc(db, 'users', uid));
    const verified = serverCheck.exists();
    const freshWorkspace = await fetchUserWorkspaceOnce(uid, displayName);
    return { verified, workspace: freshWorkspace };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export async function clearAllUserSubcollections(uid: string): Promise<void> {
  const subs = ['tasks', 'habits', 'expenses', 'notes', 'reminders', 'aiThreads'];
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  for (const sub of subs) {
    const colPath = `users/${uid}/${sub}`;
    try {
      const snap = await getDocs(query(collection(db, 'users', uid, sub), where('userId', '==', uid)));
      for (const d of snap.docs) {
        ops.push((b) => b.delete(d.ref));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  }
  if (ops.length > 0) {
    try {
      await commitBatchedOps(ops);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
    }
  }
}

export async function restoreWorkspaceToFirestore(
  uid: string,
  displayName: string,
  data: Partial<WorkspaceSnapshot>
): Promise<WorkspaceSnapshot> {
  const previousWorkspace = await fetchUserWorkspaceOnce(uid, displayName);

  const nextSettings: AppSettings = data.settings || { language: 'en', currency: 'INR', browserNotifications: false };
  const nextStats: PlayerStats = data.playerStats || {
    playerName: displayName.slice(0, 24) || 'Aarav',
    totalXp: 0,
    gamesPlayed: 0,
    dailyStreak: 0,
    lastDailyDate: null,
    bestScores: { ...DEFAULT_BEST_SCORES },
    recentHistory: [],
  };

  const buildOpsFromSnapshot = (snapData: Partial<WorkspaceSnapshot>): Array<(batch: ReturnType<typeof writeBatch>) => void> => {
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    const seenTaskIds = new Set<string>();
    for (const task of snapData.tasks || []) {
      const { id, data: docData } = buildTaskCreatePayload(uid, task);
      if (seenTaskIds.has(id)) continue;
      seenTaskIds.add(id);
      ops.push((b) => b.set(doc(db, 'users', uid, 'tasks', id), docData));
    }
    const seenHabitIds = new Set<string>();
    for (const habit of snapData.habits || []) {
      const id = toSafeFirestoreId(habit.id, 'hab');
      if (seenHabitIds.has(id)) continue;
      seenHabitIds.add(id);
      ops.push((b) =>
        b.set(doc(db, 'users', uid, 'habits', id), {
          userId: uid,
          id,
          name: habit.name.trim().slice(0, 120) || 'Habit',
          targetDaysPerWeek: clampInt(habit.targetDaysPerWeek, 1, 7, 5),
          completedDates: (habit.completedDates || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-366),
          clientCreatedAt: (habit.createdAt || new Date().toISOString()).slice(0, 40),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
    const seenExpIds = new Set<string>();
    for (const exp of snapData.expenses || []) {
      const id = toSafeFirestoreId(exp.id, 'exp');
      if (seenExpIds.has(id)) continue;
      seenExpIds.add(id);
      ops.push((b) =>
        b.set(doc(db, 'users', uid, 'expenses', id), {
          userId: uid,
          id,
          type: exp.type === 'income' ? 'income' : 'expense',
          amount: Math.max(0.01, Math.min(1000000000, Number(exp.amount) || 1)),
          category: ['food', 'transport', 'bills', 'shopping', 'health', 'salary', 'other'].includes(exp.category)
            ? exp.category
            : 'other',
          note: (exp.note || '').trim().slice(0, 200),
          date: formatDateStr(exp.date, new Date().toISOString().slice(0, 10)),
          clientCreatedAt: (exp.createdAt || new Date().toISOString()).slice(0, 40),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
    const seenNoteIds = new Set<string>();
    for (const note of snapData.notes || []) {
      const id = toSafeFirestoreId(note.id, 'note');
      if (seenNoteIds.has(id)) continue;
      seenNoteIds.add(id);
      const title = (note.title || '').trim().slice(0, 120);
      const content = (note.content || '').trim().slice(0, 8000);
      ops.push((b) =>
        b.set(doc(db, 'users', uid, 'notes', id), {
          userId: uid,
          id,
          title: title || (content ? '' : 'Note'),
          content,
          category: ['idea', 'journal', 'study', 'quick'].includes(note.category) ? note.category : 'quick',
          pinned: Boolean(note.pinned),
          clientUpdatedAt: (note.updatedAt || new Date().toISOString()).slice(0, 40),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
    const seenRemIds = new Set<string>();
    for (const rem of snapData.reminders || []) {
      const id = toSafeFirestoreId(rem.id, 'rem');
      if (seenRemIds.has(id)) continue;
      seenRemIds.add(id);
      ops.push((b) =>
        b.set(doc(db, 'users', uid, 'reminders', id), {
          userId: uid,
          id,
          title: rem.title.trim().slice(0, 140) || 'Reminder',
          dateTime: formatDateTimeStr(rem.dateTime),
          repeat: ['once', 'daily', 'weekly'].includes(rem.repeat) ? rem.repeat : 'once',
          active: Boolean(rem.active),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
    const seenThreadIds = new Set<string>();
    for (const th of snapData.aiThreads || []) {
      const id = toSafeFirestoreId(th.id, 'thr');
      if (seenThreadIds.has(id)) continue;
      seenThreadIds.add(id);
      ops.push((b) =>
        b.set(doc(db, 'users', uid, 'aiThreads', id), {
          userId: uid,
          id,
          title: (th.title || 'New Chat').trim().slice(0, 120) || 'New Chat',
          mode: ['chat', 'writer', 'translator', 'study', 'planner'].includes(th.mode) ? th.mode : 'chat',
          messages: sanitizeMessages(th.messages),
          clientUpdatedAt: (th.updatedAt || new Date().toISOString()).slice(0, 40),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
    return ops;
  };

  const ops = buildOpsFromSnapshot(data);

  try {
    await updateDoc(doc(db, 'users', uid), {
      language: nextSettings.language === 'hi' ? 'hi' : 'en',
      currency: ['INR', 'USD', 'EUR', 'GBP'].includes(nextSettings.currency) ? nextSettings.currency : 'INR',
      browserNotifications: Boolean(nextSettings.browserNotifications),
      playerName: (nextStats.playerName || displayName || 'Aarav').trim().slice(0, 24) || 'Aarav',
      totalXp: clampInt(nextStats.totalXp, 0, 10000000, 0),
      gamesPlayed: clampInt(nextStats.gamesPlayed, 0, 1000000, 0),
      dailyStreak: clampInt(nextStats.dailyStreak, 0, 10000, 0),
      lastDailyDate: nextStats.lastDailyDate && /^\d{4}-\d{2}-\d{2}$/.test(nextStats.lastDailyDate) ? nextStats.lastDailyDate : null,
      bestScores: sanitizeBestScores(nextStats.bestScores),
      recentHistory: sanitizeRecentHistory(nextStats.recentHistory),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }

  await clearAllUserSubcollections(uid);

  if (ops.length > 0) {
    try {
      await commitBatchedOps(ops);
    } catch (err) {
      const rollbackOps = buildOpsFromSnapshot(previousWorkspace);
      if (rollbackOps.length > 0) {
        await clearAllUserSubcollections(uid).catch(() => {});
        await commitBatchedOps(rollbackOps).catch(() => {});
      }
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  }

  return fetchUserWorkspaceOnce(uid, displayName);
}

export async function resetUserFirestoreWorkspace(
  uid: string,
  displayName: string,
  keepSettings: AppSettings
): Promise<WorkspaceSnapshot> {
  await clearAllUserSubcollections(uid);
  const resetStats: PlayerStats = {
    playerName: displayName.trim().slice(0, 24) || 'Aarav',
    totalXp: 0,
    gamesPlayed: 0,
    dailyStreak: 0,
    lastDailyDate: null,
    bestScores: { ...DEFAULT_BEST_SCORES },
    recentHistory: [],
  };
  await updateFirestorePlayerStats(uid, resetStats);
  return {
    settings: keepSettings,
    playerStats: resetStats,
    tasks: [],
    habits: [],
    expenses: [],
    notes: [],
    reminders: [],
    aiThreads: [],
  };
}

export async function deleteAllUserFirestoreData(uid: string): Promise<void> {
  await clearAllUserSubcollections(uid);
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}

export async function fetchFirestoreLeaderboard(filter: 'all' | GameType): Promise<LeaderboardEntry[]> {
  try {
    const q = query(collection(db, 'leaderboard'), orderBy('score', 'desc'), limit(50));
    const snap = await getDocs(q);
    const items: LeaderboardEntry[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        playerName: String(data.playerName || 'Player'),
        game: (['quiz', 'daily', 'memory', 'math', 'word', 'pattern'].includes(String(data.game))
          ? data.game
          : 'quiz') as GameType,
        score: clampInt(data.score, 0, 5000, 0),
        accuracy: clampInt(data.accuracy, 0, 100, 0),
        language: (data.language === 'hi' ? 'hi' : 'en') as Language,
        createdAt: isoFromField(data.createdAt),
      };
    });
    return filter === 'all' ? items : items.filter((e) => e.game === filter);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'leaderboard');
  }
}

export async function submitFirestoreLeaderboardScore(
  uid: string,
  payload: {
    playerName: string;
    game: GameType;
    score: number;
    accuracy: number;
    language: Language;
  }
): Promise<LeaderboardEntry[]> {
  const id = toSafeFirestoreId(`lb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, 'lb');
  const path = `leaderboard/${id}`;
  try {
    const safePlayerName = (payload.playerName || 'Aarav').trim().slice(0, 24) || 'Aarav';
    const maxScore = GAME_MAX_SCORES[payload.game] ?? 5000;
    await setDoc(doc(db, 'leaderboard', id), {
      userId: uid,
      playerName: safePlayerName,
      game: payload.game,
      score: clampInt(payload.score, 1, maxScore, 1),
      accuracy: clampInt(payload.accuracy, 0, 100, 0),
      language: payload.language === 'hi' ? 'hi' : 'en',
      createdAt: serverTimestamp(),
    });
    return fetchFirestoreLeaderboard('all');
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
