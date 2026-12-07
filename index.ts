export type Language = 'en' | 'hi';
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';
export type MainTab = 'home' | 'ai' | 'play' | 'daily';

export type AIMode = 'chat' | 'writer' | 'translator' | 'study' | 'planner';
export type DailySubTab = 'dashboard' | 'tasks' | 'habits' | 'expenses' | 'notes' | 'reminders';
export type PlaySubTab = 'quiz' | 'daily' | 'games' | 'leaderboard';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  errorCode?: string;
}

export interface ChatThread {
  id: string;
  title: string;
  mode: AIMode;
  updatedAt: string;
  messages: ChatMessage[];
}

export type TaskPriority = 'high' | 'medium' | 'low';
export type TaskCategory = 'work' | 'personal' | 'health' | 'study';

export interface TaskItem {
  id: string;
  title: string;
  priority: TaskPriority;
  category: TaskCategory;
  dueDate: string; // YYYY-MM-DD
  completed: boolean;
  createdAt: string;
}

export type NoteCategory = 'idea' | 'journal' | 'study' | 'quick';

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  category: NoteCategory;
  pinned: boolean;
  updatedAt: string;
}

export interface HabitItem {
  id: string;
  name: string;
  targetDaysPerWeek: number;
  completedDates: string[]; // YYYY-MM-DD[]
  createdAt: string;
}

export type ExpenseType = 'expense' | 'income';
export type ExpenseCategory = 'food' | 'transport' | 'bills' | 'shopping' | 'health' | 'salary' | 'other';

export interface ExpenseItem {
  id: string;
  type: ExpenseType;
  amount: number;
  category: ExpenseCategory;
  note: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export type ReminderRepeat = 'once' | 'daily' | 'weekly';

export interface ReminderItem {
  id: string;
  title: string;
  dateTime: string; // YYYY-MM-DDTHH:mm
  repeat: ReminderRepeat;
  active: boolean;
  dismissedAt?: string;
}

export type QuizCategory = 'gk' | 'science' | 'history' | 'logic' | 'arts';

export type QuizDifficulty = 'easy' | 'medium' | 'hard';

export interface QuizQuestion {
  id: string;
  category: QuizCategory;
  difficulty: QuizDifficulty;
  question: { en: string; hi: string };
  options: { en: [string, string, string, string]; hi: [string, string, string, string] };
  correctIndex: 0 | 1 | 2 | 3;
  explanation: { en: string; hi: string };
}

export type GameType = 'quiz' | 'daily' | 'memory' | 'math' | 'word' | 'pattern';

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  game: GameType;
  score: number;
  accuracy: number;
  language: Language;
  createdAt: string;
}

export interface PlayerStats {
  playerName: string;
  totalXp: number;
  gamesPlayed: number;
  dailyStreak: number;
  lastDailyDate: string | null;
  bestScores: Record<GameType, number>;
  recentHistory: Array<{
    id: string;
    game: GameType;
    score: number;
    accuracy: number;
    date: string;
  }>;
}

export interface AppSettings {
  language: Language;
  currency: CurrencyCode;
  browserNotifications: boolean;
}

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  createdAt: string;
}

export interface StorageStatus {
  engine: 'firestore-spark';
  hostingMode: 'firebase-cloud';
  durableAcrossRedeploys: true;
  projectId: string;
  firestoreDatabaseId: string;
}

export interface WorkspaceSnapshot {
  settings: AppSettings;
  playerStats: PlayerStats;
  tasks: TaskItem[];
  habits: HabitItem[];
  expenses: ExpenseItem[];
  notes: NoteItem[];
  reminders: ReminderItem[];
  aiThreads: ChatThread[];
}

export interface PendingSyncConflict {
  localCount: number;
  serverCount: number;
  localPayload: Partial<WorkspaceSnapshot>;
  serverWorkspace: WorkspaceSnapshot;
}
