import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  CalendarCheck,
  Cloud,
  CloudOff,
  Gamepad2,
  Home,
  Languages,
  SlidersHorizontal,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  browserPopupRedirectResolver,
  deleteUser,
  getRedirectResult,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { HomeHub } from './components/HomeHub';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsModal } from './components/SettingsModal';
import { ZindagiAI } from './components/ZindagiAI';
import { ZindagiDaily } from './components/ZindagiDaily';
import { ZindagiPlay } from './components/ZindagiPlay';
import { t } from './data/translations';
import {
  auth,
  firebaseProjectInfo,
  googleAuthProvider,
  isQuotaExceededError,
} from './lib/firebase';
import {
  createFirestoreExpense,
  createFirestoreHabit,
  createFirestoreNote,
  createFirestoreReminder,
  createFirestoreTask,
  createFirestoreTasksBulk,
  deleteAllUserFirestoreData,
  deleteFirestoreDoc,
  fetchUserWorkspaceOnce,
  migrateGuestWorkspaceToFirestore,
  resetUserFirestoreWorkspace,
  restoreWorkspaceToFirestore,
  subscribeToUserWorkspace,
  updateFirestoreExpense,
  updateFirestoreHabit,
  updateFirestoreNote,
  updateFirestorePlayerStats,
  updateFirestorePreferences,
  updateFirestoreReminder,
  updateFirestoreTask,
  upsertFirestoreAiThread,
} from './lib/firestoreWorkspace';
import type {
  AIMode,
  AppSettings,
  AuthUser,
  ChatThread,
  DailySubTab,
  ExpenseItem,
  GameType,
  HabitItem,
  Language,
  MainTab,
  NoteItem,
  PendingSyncConflict,
  PlayerStats,
  PlaySubTab,
  ReminderItem,
  StorageStatus,
  TaskCategory,
  TaskItem,
  TaskPriority,
  WorkspaceSnapshot,
} from './types';
import { buildBackupPayload, parseAndValidateBackup, type RestoreSummary } from './utils/backup';
import { getTodayStr } from './utils/format';

const STORAGE_KEYS = {
  settings: 'zindagi_settings_v1',
  stats: 'zindagi_play_stats_v1',
  tasks: 'zindagi_tasks_v1',
  habits: 'zindagi_habits_v1',
  expenses: 'zindagi_expenses_v1',
  notes: 'zindagi_notes_v1',
  reminders: 'zindagi_reminders_v1',
  aiThreads: 'zindagi_ai_threads_v1',
} as const;

const DEFAULT_SETTINGS: AppSettings = {
  language: 'en',
  currency: 'INR',
  browserNotifications: false,
};

const DEFAULT_STATS: PlayerStats = {
  playerName: 'Aarav',
  totalXp: 0,
  gamesPlayed: 0,
  dailyStreak: 0,
  lastDailyDate: null,
  bestScores: { quiz: 0, daily: 0, memory: 0, math: 0, word: 0, pattern: 0 },
  recentHistory: [],
};

function readLocalKey<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalKey<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Failed to persist ${key}:`, err);
  }
}

function readLocalGuestSnapshot(): {
  payload: Partial<WorkspaceSnapshot>;
  hasMeaningfulData: boolean;
} {
  const settings = readLocalKey<AppSettings>(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
  const playerStats = readLocalKey<PlayerStats>(STORAGE_KEYS.stats, DEFAULT_STATS);
  const tasks = readLocalKey<TaskItem[]>(STORAGE_KEYS.tasks, []);
  const habits = readLocalKey<HabitItem[]>(STORAGE_KEYS.habits, []);
  const expenses = readLocalKey<ExpenseItem[]>(STORAGE_KEYS.expenses, []);
  const notes = readLocalKey<NoteItem[]>(STORAGE_KEYS.notes, []);
  const reminders = readLocalKey<ReminderItem[]>(STORAGE_KEYS.reminders, []);
  const aiThreads = readLocalKey<ChatThread[]>(STORAGE_KEYS.aiThreads, []);

  const hasMeaningfulData =
    tasks.length > 0 ||
    habits.length > 0 ||
    expenses.length > 0 ||
    notes.length > 0 ||
    reminders.length > 0 ||
    aiThreads.some((th) => th.messages && th.messages.length > 0) ||
    playerStats.gamesPlayed > 0 ||
    playerStats.totalXp > 0;

  return {
    hasMeaningfulData,
    payload: {
      settings,
      playerStats,
      tasks,
      habits,
      expenses,
      notes,
      reminders,
      aiThreads,
    },
  };
}

function countWorkspaceRecords(ws: Partial<WorkspaceSnapshot>): number {
  return (
    (ws.tasks?.length ?? 0) +
    (ws.habits?.length ?? 0) +
    (ws.expenses?.length ?? 0) +
    (ws.notes?.length ?? 0) +
    (ws.reminders?.length ?? 0) +
    (ws.aiThreads?.filter((th) => th.messages && th.messages.length > 0).length ?? 0) +
    (ws.playerStats?.gamesPlayed ?? 0)
  );
}

function clearLocalPrivateGuestData(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEYS.tasks);
    window.localStorage.removeItem(STORAGE_KEYS.habits);
    window.localStorage.removeItem(STORAGE_KEYS.expenses);
    window.localStorage.removeItem(STORAGE_KEYS.notes);
    window.localStorage.removeItem(STORAGE_KEYS.reminders);
    window.localStorage.removeItem(STORAGE_KEYS.aiThreads);
    window.localStorage.removeItem(STORAGE_KEYS.stats);
  } catch {
    // ignore storage removal errors
  }
}

const FIREBASE_STORAGE_STATUS: StorageStatus = {
  engine: 'firestore-spark',
  hostingMode: 'firebase-cloud',
  durableAcrossRedeploys: true,
  projectId: firebaseProjectInfo.projectId,
  firestoreDatabaseId: firebaseProjectInfo.firestoreDatabaseId,
};

function toAuthUser(fbUser: User): AuthUser {
  return {
    id: fbUser.uid,
    email: fbUser.email || '',
    displayName: fbUser.displayName?.trim() || fbUser.email?.split('@')[0] || 'User',
    emailVerified: Boolean(fbUser.emailVerified),
    createdAt: fbUser.metadata.creationTime || new Date().toISOString(),
  };
}

function mapFirebaseAuthError(err: unknown, lang: Language): string {
  if (isQuotaExceededError(err)) {
    return lang === 'hi'
      ? 'Firebase Spark की दैनिक निःशुल्क सीमा पूरी हो गई है। कल कोटा फिर से रीसेट होगा।'
      : 'Firebase Spark daily free-tier quota reached. Quota resets daily.';
  }
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return lang === 'hi'
        ? 'Firebase Console में Google साइन-इन प्रदाता अभी चालू नहीं है। Firebase Console -> Authentication -> Sign-in method -> Google चालू करें (निःशुल्क Spark प्लान)।'
        : 'Google Sign-In is not enabled yet in Firebase Console. Enable it under Authentication -> Sign-in method -> Google (free Spark plan).';
    case 'auth/unauthorized-domain':
      return lang === 'hi'
        ? 'यह डोमेन Firebase Console में अधिकृत नहीं है। Firebase Console -> Authentication -> Settings -> Authorized domains में यह डोमेन जोड़ें।'
        : 'This domain is not authorized for Google Sign-In. Add it in Firebase Console -> Authentication -> Settings -> Authorized domains.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return lang === 'hi'
        ? 'Google साइन-इन पॉपअप पूरा होने से पहले बंद कर दिया गया।'
        : 'Google sign-in popup was closed before selecting an account.';
    case 'auth/popup-blocked':
      return lang === 'hi'
        ? 'ब्राउज़र ने साइन-इन पॉपअप ब्लॉक कर दिया। कृपया इस साइट के लिए पॉपअप अनुमति दें।'
        : 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/account-exists-with-different-credential':
      return lang === 'hi'
        ? 'यह ईमेल किसी अन्य साइन-इन विधि से जुड़ा है। कृपया अपने Google खाते से पुनः प्रयास करें।'
        : 'An account already exists with this email. Please continue using your Google account.';
    case 'auth/too-many-requests':
      return lang === 'hi'
        ? 'बहुत अधिक प्रयास हुए। कृपया कुछ समय प्रतीक्षा करें।'
        : 'Too many attempts. Please wait a moment and try again.';
    case 'auth/requires-recent-login':
      return lang === 'hi'
        ? 'सुरक्षा के लिए कृपया Google से पुनः साइन इन करके यह कार्रवाई दोहराएं।'
        : 'Please re-confirm with Google sign-in to complete this action.';
    case 'auth/api-key-service-blocked':
    case 'auth/app-not-authorized':
      return lang === 'hi'
        ? 'API कुंजी HTTP रेफ़रर प्रतिबंध के कारण साइन-इन अवरुद्ध हुआ। कृपया Google Cloud Console में अधिकृत डोमेन जांचें।'
        : 'Sign-in was blocked by API key referrer restrictions. Please verify authorized domains in Google Cloud Console.';
    case 'auth/bad-request':
      return lang === 'hi'
        ? 'प्रमाणीकरण अनुरोध अमान्य था। कृपया पुनः प्रयास करें या मोबाइल रीडायरेक्ट साइन-इन उपयोग करें।'
        : 'The authentication request was invalid. Please try again or use redirect sign-in on mobile.';
    case 'auth/network-request-failed':
      return lang === 'hi'
        ? 'Firebase से जुड़ने में नेटवर्क त्रुटि हुई। कृपया इंटरनेट जांचें।'
        : 'Network error connecting to Firebase. Please check your internet connection.';
    default:
      return lang === 'hi'
        ? 'Google साइन-इन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।'
        : 'Could not complete Google Sign-In. Please try again.';
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [aiLaunchMode, setAiLaunchMode] = useState<AIMode>('chat');
  const [playLaunchSubTab, setPlayLaunchSubTab] = useState<PlaySubTab>('quiz');
  const [dailyLaunchSubTab, setDailyLaunchSubTab] = useState<DailySubTab>('dashboard');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [storageStatus] = useState<StorageStatus>(FIREBASE_STORAGE_STATUS);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingSyncConflict, setPendingSyncConflict] = useState<PendingSyncConflict | null>(null);

  const [settings, setSettingsState] = useState<AppSettings>(() =>
    readLocalKey(STORAGE_KEYS.settings, DEFAULT_SETTINGS)
  );
  const [playerStats, setPlayerStatsState] = useState<PlayerStats>(() =>
    readLocalKey(STORAGE_KEYS.stats, DEFAULT_STATS)
  );
  const [tasks, setTasksState] = useState<TaskItem[]>(() =>
    readLocalKey(STORAGE_KEYS.tasks, [])
  );
  const [habits, setHabitsState] = useState<HabitItem[]>(() =>
    readLocalKey(STORAGE_KEYS.habits, [])
  );
  const [expenses, setExpensesState] = useState<ExpenseItem[]>(() =>
    readLocalKey(STORAGE_KEYS.expenses, [])
  );
  const [notes, setNotesState] = useState<NoteItem[]>(() =>
    readLocalKey(STORAGE_KEYS.notes, [])
  );
  const [reminders, setRemindersState] = useState<ReminderItem[]>(() =>
    readLocalKey(STORAGE_KEYS.reminders, [])
  );
  const [aiThreads, setAiThreadsState] = useState<ChatThread[]>(() =>
    readLocalKey(STORAGE_KEYS.aiThreads, [])
  );

  const authUserRef = useRef<AuthUser | null>(authUser);
  authUserRef.current = authUser;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const playerStatsRef = useRef(playerStats);
  playerStatsRef.current = playerStats;
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const habitsRef = useRef(habits);
  habitsRef.current = habits;
  const expensesRef = useRef(expenses);
  expensesRef.current = expenses;
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const remindersRef = useRef(reminders);
  remindersRef.current = reminders;
  const aiThreadsRef = useRef(aiThreads);
  aiThreadsRef.current = aiThreads;

  const threadTimersRef = useRef<Map<string, number>>(new Map());
  const firestoreUnsubRef = useRef<(() => void) | null>(null);
  const subscribedUidRef = useRef<string | null>(null);
  const enteringUidRef = useRef<string | null>(null);
  const enteringPromiseRef = useRef<Promise<{ ok: boolean; notice?: string; error?: string }> | null>(null);
  const pendingSyncConflictRef = useRef<PendingSyncConflict | null>(null);
  pendingSyncConflictRef.current = pendingSyncConflict;

  const [toastMessage, setToastMessage] = useState('');
  const notifiedRemindersRef = useRef<Set<string>>(new Set());

  const copy = t(settings.language);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage((prev) => (prev === msg ? '' : prev)), 3600);
  }, []);

  const detachFirestoreListeners = useCallback(() => {
    if (firestoreUnsubRef.current) {
      firestoreUnsubRef.current();
      firestoreUnsubRef.current = null;
    }
    subscribedUidRef.current = null;
  }, []);

  const handleFirestoreFailure = useCallback(
    (err: unknown) => {
      if (isQuotaExceededError(err)) {
        showToast(
          settingsRef.current.language === 'hi'
            ? 'Firebase Spark की दैनिक निःशुल्क सीमा पूरी हो गई है। कल कोटा रीसेट होगा।'
            : 'Firebase Spark daily free-tier limit reached. Quota resets daily.'
        );
      } else {
        showToast(
          settingsRef.current.language === 'hi'
            ? 'Cloud Firestore सिंक में अस्थायी त्रुटि हुई। कृपया कनेक्शन जांचें।'
            : 'Could not sync changes to Cloud Firestore. Please check your connection.'
        );
      }
    },
    [showToast]
  );

  const applyWorkspaceSnapshot = useCallback((ws: WorkspaceSnapshot) => {
    setSettingsState(ws.settings);
    settingsRef.current = ws.settings;
    setPlayerStatsState(ws.playerStats);
    playerStatsRef.current = ws.playerStats;
    setTasksState(ws.tasks);
    tasksRef.current = ws.tasks;
    setHabitsState(ws.habits);
    habitsRef.current = ws.habits;
    setExpensesState(ws.expenses);
    expensesRef.current = ws.expenses;
    setNotesState(ws.notes);
    notesRef.current = ws.notes;
    setRemindersState(ws.reminders);
    remindersRef.current = ws.reminders;
    setAiThreadsState(ws.aiThreads);
    aiThreadsRef.current = ws.aiThreads;
  }, []);

  const attachRealtimeListeners = useCallback(
    (uid: string) => {
      if (subscribedUidRef.current === uid && firestoreUnsubRef.current) return;
      detachFirestoreListeners();
      subscribedUidRef.current = uid;
      firestoreUnsubRef.current = subscribeToUserWorkspace(uid, {
        onProfile: (nextSettings, nextStats) => {
          settingsRef.current = nextSettings;
          setSettingsState(nextSettings);
          playerStatsRef.current = nextStats;
          setPlayerStatsState(nextStats);
        },
        onTasks: (items) => {
          tasksRef.current = items;
          setTasksState(items);
        },
        onHabits: (items) => {
          habitsRef.current = items;
          setHabitsState(items);
        },
        onExpenses: (items) => {
          expensesRef.current = items;
          setExpensesState(items);
        },
        onNotes: (items) => {
          notesRef.current = items;
          setNotesState(items);
        },
        onReminders: (items) => {
          remindersRef.current = items;
          setRemindersState(items);
        },
        onAiThreads: (items) => {
          if (threadTimersRef.current.size === 0) {
            aiThreadsRef.current = items;
            setAiThreadsState(items);
          }
        },
        onError: handleFirestoreFailure,
      });
    },
    [detachFirestoreListeners, handleFirestoreFailure]
  );

  const enterVerifiedFirestoreSession = useCallback(
    async (fbUser: User): Promise<{ ok: boolean; notice?: string; error?: string }> => {
      const mapped = toAuthUser(fbUser);
      setAuthUser(mapped);
      authUserRef.current = mapped;

      if (subscribedUidRef.current === fbUser.uid && firestoreUnsubRef.current) {
        return { ok: true };
      }

      if (enteringUidRef.current === fbUser.uid && enteringPromiseRef.current) {
        return enteringPromiseRef.current;
      }

      const run = async (): Promise<{ ok: boolean; notice?: string; error?: string }> => {
        enteringUidRef.current = fbUser.uid;
        setIsSyncing(true);
        try {
          const serverWorkspace = await fetchUserWorkspaceOnce(fbUser.uid, mapped.displayName);
          const localSnapshot = readLocalGuestSnapshot();
          const serverCount = countWorkspaceRecords(serverWorkspace);

          if (!localSnapshot.hasMeaningfulData) {
            setPendingSyncConflict(null);
            applyWorkspaceSnapshot(serverWorkspace);
            attachRealtimeListeners(fbUser.uid);
            return { ok: true };
          }

          // Guest data exists locally: always ask user confirmation before migrating into their Google account
          const localCount = countWorkspaceRecords(localSnapshot.payload);
          setPendingSyncConflict({
            localCount,
            serverCount,
            localPayload: localSnapshot.payload,
            serverWorkspace,
          });
          applyWorkspaceSnapshot(serverWorkspace);
          attachRealtimeListeners(fbUser.uid);
          return {
            ok: true,
            notice: t(serverWorkspace.settings.language).common.accountSync.conflictTitle,
          };
        } catch (err) {
          handleFirestoreFailure(err);
          return {
            ok: false,
            error: mapFirebaseAuthError(err, settingsRef.current.language),
          };
        } finally {
          enteringUidRef.current = null;
          enteringPromiseRef.current = null;
          setIsSyncing(false);
        }
      };

      const promise = run();
      enteringPromiseRef.current = promise;
      return promise;
    },
    [applyWorkspaceSnapshot, attachRealtimeListeners, handleFirestoreFailure]
  );

  // Hydrate Firebase Auth session on startup (including mobile redirect sign-in results)
  useEffect(() => {
    let active = true;
    void getRedirectResult(auth)
      .then((cred) => {
        if (!active || !cred?.user) return;
        if (!cred.user.emailVerified) {
          void signOut(auth).catch(() => {});
          showToast(
            settingsRef.current.language === 'hi'
              ? 'कृपया सत्यापित ईमेल वाले Google खाते से साइन इन करें।'
              : 'Please sign in with a Google account that has a verified email address.'
          );
          return;
        }
        void enterVerifiedFirestoreSession(cred.user);
      })
      .catch((err) => {
        if (!active) return;
        showToast(mapFirebaseAuthError(err, settingsRef.current.language));
      });

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (!fbUser || !fbUser.emailVerified) {
        detachFirestoreListeners();
        enteringUidRef.current = null;
        enteringPromiseRef.current = null;
        setAuthUser(null);
        authUserRef.current = null;
        setPendingSyncConflict(null);
        return;
      }

      void enterVerifiedFirestoreSession(fbUser);
    });

    return () => {
      active = false;
      unsub();
      detachFirestoreListeners();
    };
  }, [detachFirestoreListeners, enterVerifiedFirestoreSession, showToast]);

  const refreshFromServer = useCallback(async () => {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified || threadTimersRef.current.size > 0 || pendingSyncConflictRef.current) {
      return;
    }
    setIsSyncing(true);
    try {
      const ws = await fetchUserWorkspaceOnce(
        fbUser.uid,
        authUserRef.current?.displayName || fbUser.displayName || 'Aarav'
      );
      applyWorkspaceSnapshot(ws);
    } catch (err) {
      handleFirestoreFailure(err);
    } finally {
      setIsSyncing(false);
    }
  }, [applyWorkspaceSnapshot, handleFirestoreFailure]);

  useEffect(() => {
    document.documentElement.lang = settings.language === 'hi' ? 'hi' : 'en';
  }, [settings.language]);

  // Check due reminders every 30s while app is open
  useEffect(() => {
    const checkDue = () => {
      const d = new Date();
      const nowStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      const canBrowserNotify =
        settings.browserNotifications &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted';

      reminders.forEach((r) => {
        const key = `${r.id}:${r.dateTime}`;
        if (r.active && r.dateTime <= nowStr && !notifiedRemindersRef.current.has(key)) {
          notifiedRemindersRef.current.add(key);
          setToastMessage(
            `${settings.language === 'hi' ? 'रिमाइंडर' : 'Reminder'}: ${r.title}`
          );
          if (canBrowserNotify) {
            try {
              new Notification('Zindagi Hub', {
                body: r.title,
                icon: '/pwa-192x192.png',
              });
            } catch {
              // Ignore restricted notification constructor errors
            }
          }
        }
      });
    };

    checkDue();
    const timer = window.setInterval(checkDue, 30000);
    return () => window.clearInterval(timer);
  }, [reminders, settings.browserNotifications, settings.language]);

  // =========================================================================
  // Firebase Auth & Safe Non-Overwriting Migration Handlers
  // =========================================================================

  const handleResolveConflictMerge = async (): Promise<{ ok: boolean; notice?: string; error?: string }> => {
    const conflict = pendingSyncConflictRef.current;
    const fbUser = auth.currentUser;
    if (!conflict || !fbUser || !fbUser.emailVerified) return { ok: true };
    try {
      const migRes = await migrateGuestWorkspaceToFirestore(
        fbUser.uid,
        authUserRef.current?.displayName || fbUser.displayName || 'Aarav',
        conflict.localPayload
      );
      if (migRes.verified) {
        clearLocalPrivateGuestData();
        setPendingSyncConflict(null);
        applyWorkspaceSnapshot(migRes.workspace);
        const notice = t(migRes.workspace.settings.language).common.accountSync.conflictResolvedMerged;
        showToast(notice);
        return { ok: true, notice };
      }
      return {
        ok: false,
        error:
          settingsRef.current.language === 'hi'
            ? 'डेटा मर्ज सत्यापित नहीं हो सका। आपका स्थानीय डेटा सुरक्षित है।'
            : 'Could not verify merge in Cloud Firestore. Your local data was kept intact.',
      };
    } catch (err) {
      return {
        ok: false,
        error: mapFirebaseAuthError(err, settingsRef.current.language),
      };
    }
  };

  const handleResolveConflictKeepServer = (): { ok: boolean; notice: string } => {
    const conflict = pendingSyncConflictRef.current;
    if (conflict) {
      applyWorkspaceSnapshot(conflict.serverWorkspace);
    }
    clearLocalPrivateGuestData();
    setPendingSyncConflict(null);
    const notice = t(settingsRef.current.language).common.accountSync.conflictResolvedServer;
    showToast(notice);
    return { ok: true, notice };
  };

  const handleGoogleRedirectSignIn = async (): Promise<{ ok: boolean; error?: string; notice?: string }> => {
    const inIframe = typeof window !== 'undefined' && window.self !== window.top;
    if (inIframe) {
      return {
        ok: false,
        error:
          settingsRef.current.language === 'hi'
            ? 'रीडायरेक्ट साइन-इन के लिए कृपया ऐप को सीधे ब्राउज़र टैब में खोलें।'
            : 'Please open the app in a direct browser tab to use redirect sign-in.',
      };
    }
    try {
      await signInWithRedirect(auth, googleAuthProvider, browserPopupRedirectResolver);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: mapFirebaseAuthError(err, settingsRef.current.language),
      };
    }
  };

  const handleGoogleSignIn = async (): Promise<{ ok: boolean; error?: string; notice?: string }> => {
    const inIframe = typeof window !== 'undefined' && window.self !== window.top;
    const isMobile =
      typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const isStandalonePwa =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(display-mode: standalone)').matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true);

    if (!inIframe && isMobile && isStandalonePwa) {
      return handleGoogleRedirectSignIn();
    }

    try {
      const cred = await signInWithPopup(auth, googleAuthProvider, browserPopupRedirectResolver);
      if (!cred.user.emailVerified) {
        await signOut(auth).catch(() => {});
        return {
          ok: false,
          error:
            settingsRef.current.language === 'hi'
              ? 'कृपया सत्यापित ईमेल वाले Google खाते से साइन इन करें।'
              : 'Please sign in with a Google account that has a verified email address.',
        };
      }
      return await enterVerifiedFirestoreSession(cred.user);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
      const shouldFallbackToRedirect =
        !inIframe &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment' ||
          code === 'auth/web-storage-unsupported');

      if (shouldFallbackToRedirect) {
        return handleGoogleRedirectSignIn();
      }

      return {
        ok: false,
        error: mapFirebaseAuthError(err, settingsRef.current.language),
      };
    }
  };

  const handleLogout = async () => {
    detachFirestoreListeners();
    enteringUidRef.current = null;
    enteringPromiseRef.current = null;
    await signOut(auth);
    setAuthUser(null);
    authUserRef.current = null;
    setPendingSyncConflict(null);
    for (const timer of threadTimersRef.current.values()) {
      window.clearTimeout(timer);
    }
    threadTimersRef.current.clear();

    // Clear in-memory private user records so another user on the same browser never sees them
    const keptPrefs = { ...DEFAULT_SETTINGS, language: settingsRef.current.language, currency: settingsRef.current.currency };
    applyWorkspaceSnapshot({
      settings: keptPrefs,
      playerStats: DEFAULT_STATS,
      tasks: [],
      habits: [],
      expenses: [],
      notes: [],
      reminders: [],
      aiThreads: [],
    });
    showToast(settingsRef.current.language === 'hi' ? 'साइन आउट हो गया।' : 'Signed out.');
  };

  const handleDeleteAccount = async (): Promise<{ ok: boolean; error?: string; notice?: string }> => {
    const fbUser = auth.currentUser;
    if (!fbUser) {
      return {
        ok: false,
        error: settingsRef.current.language === 'hi' ? 'कोई सक्रिय खाता नहीं मिला।' : 'No active account found.',
      };
    }

    try {
      await reauthenticateWithPopup(fbUser, googleAuthProvider, browserPopupRedirectResolver);

      if (fbUser.emailVerified) {
        await deleteAllUserFirestoreData(fbUser.uid);
      }
      await deleteUser(fbUser);

      detachFirestoreListeners();
      enteringUidRef.current = null;
      setAuthUser(null);
      authUserRef.current = null;
      setPendingSyncConflict(null);
      for (const timer of threadTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      threadTimersRef.current.clear();
      clearLocalPrivateGuestData();

      const keptPrefs = {
        ...DEFAULT_SETTINGS,
        language: settingsRef.current.language,
        currency: settingsRef.current.currency,
      };
      applyWorkspaceSnapshot({
        settings: keptPrefs,
        playerStats: DEFAULT_STATS,
        tasks: [],
        habits: [],
        expenses: [],
        notes: [],
        reminders: [],
        aiThreads: [],
      });
      const notice = t(settingsRef.current.language).common.accountSync.accountDeletedNotice;
      showToast(notice);
      return { ok: true, notice };
    } catch (err) {
      return {
        ok: false,
        error: mapFirebaseAuthError(err, settingsRef.current.language),
      };
    }
  };

  // =========================================================================
  // Synced State Mutators (LocalStorage in Guest Mode, Cloud Firestore when Signed In & Verified)
  // =========================================================================

  const getActiveCloudUid = (): string | null => {
    const u = authUserRef.current;
    return u && u.emailVerified ? u.id : null;
  };

  const handleUpdateSettings = (nextPatch: Partial<AppSettings>) => {
    const next = { ...settingsRef.current, ...nextPatch };
    settingsRef.current = next;
    setSettingsState(next);
    const uid = getActiveCloudUid();
    if (!uid) {
      writeLocalKey(STORAGE_KEYS.settings, next);
    } else {
      void updateFirestorePreferences(uid, nextPatch).catch(handleFirestoreFailure);
    }
  };

  const handleUpdatePlayerName = (name: string) => {
    const next: PlayerStats = { ...playerStatsRef.current, playerName: name };
    playerStatsRef.current = next;
    setPlayerStatsState(next);
    const uid = getActiveCloudUid();
    if (!uid) {
      writeLocalKey(STORAGE_KEYS.stats, next);
    } else {
      void updateFirestorePlayerStats(uid, next).catch(handleFirestoreFailure);
    }
  };

  const handleSetTasks: React.Dispatch<React.SetStateAction<TaskItem[]>> = useCallback(
    (updater) => {
      const prev = tasksRef.current;
      const next = typeof updater === 'function' ? updater(prev) : updater;
      tasksRef.current = next;
      setTasksState(next);

      const uid = getActiveCloudUid();
      if (!uid) {
        writeLocalKey(STORAGE_KEYS.tasks, next);
        return;
      }

      const prevMap = new Map(prev.map((item) => [item.id, item]));
      const nextMap = new Map(next.map((item) => [item.id, item]));

      for (const item of prev) {
        if (!nextMap.has(item.id)) {
          void deleteFirestoreDoc(uid, 'tasks', item.id).catch(handleFirestoreFailure);
        }
      }
      for (const item of next) {
        const old = prevMap.get(item.id);
        if (!old) {
          void createFirestoreTask(uid, item).catch(handleFirestoreFailure);
        } else if (
          old.title !== item.title ||
          old.completed !== item.completed ||
          old.priority !== item.priority ||
          old.category !== item.category ||
          old.dueDate !== item.dueDate
        ) {
          void updateFirestoreTask(uid, item).catch(handleFirestoreFailure);
        }
      }
    },
    [handleFirestoreFailure]
  );

  const handleSetHabits: React.Dispatch<React.SetStateAction<HabitItem[]>> = useCallback(
    (updater) => {
      const prev = habitsRef.current;
      const next = typeof updater === 'function' ? updater(prev) : updater;
      habitsRef.current = next;
      setHabitsState(next);

      const uid = getActiveCloudUid();
      if (!uid) {
        writeLocalKey(STORAGE_KEYS.habits, next);
        return;
      }

      const prevMap = new Map(prev.map((item) => [item.id, item]));
      const nextMap = new Map(next.map((item) => [item.id, item]));

      for (const item of prev) {
        if (!nextMap.has(item.id)) {
          void deleteFirestoreDoc(uid, 'habits', item.id).catch(handleFirestoreFailure);
        }
      }
      for (const item of next) {
        const old = prevMap.get(item.id);
        if (!old) {
          void createFirestoreHabit(uid, item).catch(handleFirestoreFailure);
        } else if (
          old.name !== item.name ||
          old.targetDaysPerWeek !== item.targetDaysPerWeek ||
          JSON.stringify(old.completedDates) !== JSON.stringify(item.completedDates)
        ) {
          void updateFirestoreHabit(uid, item).catch(handleFirestoreFailure);
        }
      }
    },
    [handleFirestoreFailure]
  );

  const handleSetExpenses: React.Dispatch<React.SetStateAction<ExpenseItem[]>> = useCallback(
    (updater) => {
      const prev = expensesRef.current;
      const next = typeof updater === 'function' ? updater(prev) : updater;
      expensesRef.current = next;
      setExpensesState(next);

      const uid = getActiveCloudUid();
      if (!uid) {
        writeLocalKey(STORAGE_KEYS.expenses, next);
        return;
      }

      const prevMap = new Map(prev.map((item) => [item.id, item]));
      const nextMap = new Map(next.map((item) => [item.id, item]));

      for (const item of prev) {
        if (!nextMap.has(item.id)) {
          void deleteFirestoreDoc(uid, 'expenses', item.id).catch(handleFirestoreFailure);
        }
      }
      for (const item of next) {
        const old = prevMap.get(item.id);
        if (!old) {
          void createFirestoreExpense(uid, item).catch(handleFirestoreFailure);
        } else if (
          old.amount !== item.amount ||
          old.type !== item.type ||
          old.category !== item.category ||
          old.note !== item.note ||
          old.date !== item.date
        ) {
          void updateFirestoreExpense(uid, item).catch(handleFirestoreFailure);
        }
      }
    },
    [handleFirestoreFailure]
  );

  const handleSetNotes: React.Dispatch<React.SetStateAction<NoteItem[]>> = useCallback(
    (updater) => {
      const prev = notesRef.current;
      const next = typeof updater === 'function' ? updater(prev) : updater;
      notesRef.current = next;
      setNotesState(next);

      const uid = getActiveCloudUid();
      if (!uid) {
        writeLocalKey(STORAGE_KEYS.notes, next);
        return;
      }

      const prevMap = new Map(prev.map((item) => [item.id, item]));
      const nextMap = new Map(next.map((item) => [item.id, item]));

      for (const item of prev) {
        if (!nextMap.has(item.id)) {
          void deleteFirestoreDoc(uid, 'notes', item.id).catch(handleFirestoreFailure);
        }
      }
      for (const item of next) {
        const old = prevMap.get(item.id);
        if (!old) {
          void createFirestoreNote(uid, item).catch(handleFirestoreFailure);
        } else if (
          old.title !== item.title ||
          old.content !== item.content ||
          old.category !== item.category ||
          old.pinned !== item.pinned ||
          old.updatedAt !== item.updatedAt
        ) {
          void updateFirestoreNote(uid, item).catch(handleFirestoreFailure);
        }
      }
    },
    [handleFirestoreFailure]
  );

  const handleSetReminders: React.Dispatch<React.SetStateAction<ReminderItem[]>> = useCallback(
    (updater) => {
      const prev = remindersRef.current;
      const next = typeof updater === 'function' ? updater(prev) : updater;
      remindersRef.current = next;
      setRemindersState(next);

      const uid = getActiveCloudUid();
      if (!uid) {
        writeLocalKey(STORAGE_KEYS.reminders, next);
        return;
      }

      const prevMap = new Map(prev.map((item) => [item.id, item]));
      const nextMap = new Map(next.map((item) => [item.id, item]));

      for (const item of prev) {
        if (!nextMap.has(item.id)) {
          void deleteFirestoreDoc(uid, 'reminders', item.id).catch(handleFirestoreFailure);
        }
      }
      for (const item of next) {
        const old = prevMap.get(item.id);
        if (!old) {
          void createFirestoreReminder(uid, item).catch(handleFirestoreFailure);
        } else if (
          old.title !== item.title ||
          old.dateTime !== item.dateTime ||
          old.repeat !== item.repeat ||
          old.active !== item.active
        ) {
          void updateFirestoreReminder(uid, item).catch(handleFirestoreFailure);
        }
      }
    },
    [handleFirestoreFailure]
  );

  const handleSetAiThreads: React.Dispatch<React.SetStateAction<ChatThread[]>> = useCallback(
    (updater) => {
      const prev = aiThreadsRef.current;
      const next = typeof updater === 'function' ? updater(prev) : updater;
      aiThreadsRef.current = next;
      setAiThreadsState(next);

      const uid = getActiveCloudUid();
      if (!uid) {
        writeLocalKey(STORAGE_KEYS.aiThreads, next);
        return;
      }

      const prevMap = new Map(prev.map((th) => [th.id, th]));
      const nextMap = new Map(next.map((th) => [th.id, th]));

      for (const th of prev) {
        if (!nextMap.has(th.id)) {
          const pendingTimer = threadTimersRef.current.get(th.id);
          if (pendingTimer) {
            window.clearTimeout(pendingTimer);
            threadTimersRef.current.delete(th.id);
          }
          void deleteFirestoreDoc(uid, 'aiThreads', th.id).catch(handleFirestoreFailure);
        }
      }

      for (const th of next) {
        const old = prevMap.get(th.id);
        const changed = !old || JSON.stringify(old) !== JSON.stringify(th);
        if (!changed) continue;

        const existingTimer = threadTimersRef.current.get(th.id);
        if (existingTimer) window.clearTimeout(existingTimer);

        const timerId = window.setTimeout(() => {
          threadTimersRef.current.delete(th.id);
          const activeUid = getActiveCloudUid();
          if (!activeUid) return;
          const latest = aiThreadsRef.current.find((item) => item.id === th.id);
          if (!latest) return;
          void upsertFirestoreAiThread(activeUid, latest).catch(handleFirestoreFailure);
        }, 700);
        threadTimersRef.current.set(th.id, timerId);
      }
    },
    [handleFirestoreFailure]
  );

  const handleEnableBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') {
      showToast(
        settings.language === 'hi'
          ? 'यह ब्राउज़र नोटिफिकेशन का समर्थन नहीं करता।'
          : 'Browser notifications are not supported on this device.'
      );
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        handleUpdateSettings({ browserNotifications: true });
        showToast(
          settings.language === 'hi' ? 'ब्राउज़र अलर्ट चालू हो गए।' : 'Browser alerts enabled.'
        );
      } else {
        handleUpdateSettings({ browserNotifications: false });
        showToast(
          settings.language === 'hi'
            ? 'ब्राउज़र अलर्ट की अनुमति नहीं दी गई।'
            : 'Notification permission was declined.'
        );
      }
    } catch {
      handleUpdateSettings({ browserNotifications: false });
      showToast(
        settings.language === 'hi'
          ? 'इस विंडो में ब्राउज़र नोटिफिकेशन अनुमति उपलब्ध नहीं है।'
          : 'Browser notification permission is restricted in this view.'
      );
    }
  };

  const handleRecordGame = (game: GameType, score: number, accuracy: number, isDaily = false) => {
    const today = getTodayStr();
    const yesterday = getTodayStr(-1);
    const prev = playerStatsRef.current;

    let nextStreak = prev.dailyStreak;
    let nextLastDaily = prev.lastDailyDate;
    if (isDaily && prev.lastDailyDate !== today) {
      nextStreak = prev.lastDailyDate === yesterday ? prev.dailyStreak + 1 : 1;
      nextLastDaily = today;
    }

    const optimistic: PlayerStats = {
      ...prev,
      totalXp: prev.totalXp + Math.max(10, Math.round(score / 2)),
      gamesPlayed: prev.gamesPlayed + 1,
      dailyStreak: nextStreak,
      lastDailyDate: nextLastDaily,
      bestScores: {
        ...prev.bestScores,
        [game]: Math.max(prev.bestScores[game] || 0, score),
      },
      recentHistory: [
        {
          id: `${Date.now()}`,
          game,
          score,
          accuracy,
          date: new Date().toISOString(),
        },
        ...prev.recentHistory,
      ].slice(0, 25),
    };
    playerStatsRef.current = optimistic;
    setPlayerStatsState(optimistic);

    const uid = getActiveCloudUid();
    if (!uid) {
      writeLocalKey(STORAGE_KEYS.stats, optimistic);
    } else {
      void updateFirestorePlayerStats(uid, optimistic).catch(handleFirestoreFailure);
    }
  };

  const handleAddTasksFromPlan = (
    items: Array<{ title: string; category: TaskCategory; priority: TaskPriority }>
  ) => {
    const today = getTodayStr();
    const newTasks: TaskItem[] = items.map((item, idx) => ({
      id: `tsk-ai-${Date.now()}-${idx}`,
      title: item.title,
      category: item.category,
      priority: item.priority,
      dueDate: today,
      completed: false,
      createdAt: new Date().toISOString(),
    }));
    const next = [...newTasks, ...tasksRef.current];
    tasksRef.current = next;
    setTasksState(next);

    const uid = getActiveCloudUid();
    if (!uid) {
      writeLocalKey(STORAGE_KEYS.tasks, next);
    } else {
      void createFirestoreTasksBulk(uid, newTasks).catch(handleFirestoreFailure);
    }
    showToast(copy.ai.planAdded);
  };

  const handleDismissReminder = (id: string) => {
    handleSetReminders((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        if (r.repeat === 'once') {
          return { ...r, active: false };
        }
        const parsed = new Date(r.dateTime);
        if (Number.isNaN(parsed.getTime())) return { ...r, active: false };
        parsed.setDate(parsed.getDate() + (r.repeat === 'weekly' ? 7 : 1));
        const nextDt = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}T${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`;
        return { ...r, dateTime: nextDt, active: true };
      })
    );
  };

  const handleExportData = async () => {
    const payload = buildBackupPayload({
      settings: settingsRef.current,
      playerStats: playerStatsRef.current,
      tasks: tasksRef.current,
      habits: habitsRef.current,
      expenses: expensesRef.current,
      notes: notesRef.current,
      reminders: remindersRef.current,
      aiThreads: aiThreadsRef.current,
    });

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zindagi-hub-backup-${getTodayStr()}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportData = async (
    rawJson: string
  ): Promise<{ ok: boolean; error?: string; summary?: RestoreSummary }> => {
    const result = parseAndValidateBackup(rawJson);
    if (!result.ok) {
      return {
        ok: false,
        error: settingsRef.current.language === 'hi' ? result.errorHi : result.error,
      };
    }

    const { data, summary } = result;
    const uid = getActiveCloudUid();
    if (uid) {
      try {
        const ws = await restoreWorkspaceToFirestore(
          uid,
          authUserRef.current?.displayName || 'Aarav',
          data
        );
        applyWorkspaceSnapshot(ws);
        return { ok: true, summary };
      } catch (err) {
        return {
          ok: false,
          error: mapFirebaseAuthError(err, settingsRef.current.language),
        };
      }
    }

    if (data.tasks) {
      tasksRef.current = data.tasks;
      setTasksState(data.tasks);
      writeLocalKey(STORAGE_KEYS.tasks, data.tasks);
    }
    if (data.habits) {
      habitsRef.current = data.habits;
      setHabitsState(data.habits);
      writeLocalKey(STORAGE_KEYS.habits, data.habits);
    }
    if (data.expenses) {
      expensesRef.current = data.expenses;
      setExpensesState(data.expenses);
      writeLocalKey(STORAGE_KEYS.expenses, data.expenses);
    }
    if (data.notes) {
      notesRef.current = data.notes;
      setNotesState(data.notes);
      writeLocalKey(STORAGE_KEYS.notes, data.notes);
    }
    if (data.reminders) {
      remindersRef.current = data.reminders;
      setRemindersState(data.reminders);
      writeLocalKey(STORAGE_KEYS.reminders, data.reminders);
    }
    if (data.playerStats) {
      playerStatsRef.current = data.playerStats;
      setPlayerStatsState(data.playerStats);
      writeLocalKey(STORAGE_KEYS.stats, data.playerStats);
    }
    if (data.settings) {
      settingsRef.current = data.settings;
      setSettingsState(data.settings);
      writeLocalKey(STORAGE_KEYS.settings, data.settings);
    }
    if (data.aiThreads) {
      aiThreadsRef.current = data.aiThreads;
      setAiThreadsState(data.aiThreads);
      writeLocalKey(STORAGE_KEYS.aiThreads, data.aiThreads);
    }

    return { ok: true, summary };
  };

  const handleResetAllData = async () => {
    const uid = getActiveCloudUid();
    if (uid) {
      try {
        const ws = await resetUserFirestoreWorkspace(
          uid,
          authUserRef.current?.displayName || 'Aarav',
          settingsRef.current
        );
        applyWorkspaceSnapshot(ws);
      } catch (err) {
        handleFirestoreFailure(err);
      }
      return;
    }

    applyWorkspaceSnapshot({
      settings: settingsRef.current,
      playerStats: DEFAULT_STATS,
      tasks: [],
      habits: [],
      expenses: [],
      notes: [],
      reminders: [],
      aiThreads: [],
    });
    clearLocalPrivateGuestData();
  };

  const navItems: Array<{ id: MainTab; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: copy.nav.home, icon: <Home className="h-5 w-5" /> },
    { id: 'ai', label: copy.nav.ai, icon: <Bot className="h-5 w-5" /> },
    { id: 'play', label: copy.nav.play, icon: <Gamepad2 className="h-5 w-5" /> },
    { id: 'daily', label: copy.nav.daily, icon: <CalendarCheck className="h-5 w-5" /> },
  ];

  return (
    <div className="min-h-dvh flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:justify-between border-r border-white/[0.08] bg-[#090E1B]/95 p-5 sticky top-0 h-dvh">
        <div className="space-y-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('home');
            }}
            className="flex items-center gap-3 text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <img
              src="/icon.svg"
              alt="Zindagi Hub"
              className="h-9 w-9 rounded-xl"
              referrerPolicy="no-referrer"
            />
            <span className="font-display">{copy.brand}</span>
          </a>

          <nav aria-label="Main Navigation" className="space-y-1.5">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="flex min-h-[46px] w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] transition-colors whitespace-nowrap"
        >
          <SlidersHorizontal className="h-4 w-4 text-indigo-300" aria-hidden="true" />
          <span>{copy.nav.settings}</span>
        </button>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar (Mobile + Desktop) */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#070B14]/85 px-3 backdrop-blur-md sm:gap-4 sm:px-6 md:h-16">
          <div className="flex min-w-0 items-center gap-2 md:hidden">
            <img
              src="/icon.svg"
              alt="Zindagi Hub"
              className="h-7 w-7 shrink-0 rounded-lg"
              referrerPolicy="no-referrer"
            />
            <span className="font-display truncate text-sm sm:text-base font-bold text-white">
              {copy.brand}
            </span>
          </div>

          <p className="hidden md:block text-sm font-semibold text-slate-200 whitespace-nowrap">
            {navItems.find((n) => n.id === activeTab)?.label}
          </p>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton language={settings.language} compact />

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#0D1426] px-2.5 sm:px-3 text-xs font-semibold text-slate-100 hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0"
              aria-label={copy.common.accountSync.accountTitle}
            >
              {authUser ? (
                authUser.emailVerified ? (
                  <Cloud className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                ) : (
                  <CloudOff className="h-4 w-4 text-amber-400" aria-hidden="true" />
                )
              ) : (
                <CloudOff className="h-4 w-4 text-slate-400" aria-hidden="true" />
              )}
              <span className="max-w-[68px] sm:max-w-[100px] truncate">
                {authUser ? authUser.displayName : copy.common.accountSync.signIn}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleUpdateSettings({
                  language: settings.language === 'en' ? 'hi' : 'en',
                })
              }
              aria-label="Switch language"
              className="inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#0D1426] px-2.5 sm:px-3 text-xs font-semibold text-slate-100 hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0"
            >
              <Languages className="h-4 w-4 text-indigo-300" aria-hidden="true" />
              <span>{settings.language === 'en' ? 'हिंदी' : 'EN'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={copy.nav.settings}
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/10 bg-[#0D1426] text-slate-200 hover:bg-white/[0.08] md:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 md:pb-10">
          {pendingSyncConflict && !settingsOpen && (
            <div className="mb-5 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-amber-200">
                    {copy.common.accountSync.conflictTitle}
                  </p>
                  <p className="mt-1 text-xs text-amber-100/90">
                    {copy.common.accountSync.conflictDesc} ({copy.common.accountSync.deviceItemsLabel}:{' '}
                    <strong>{pendingSyncConflict.localCount}</strong> ·{' '}
                    {copy.common.accountSync.accountItemsLabel}:{' '}
                    <strong>{pendingSyncConflict.serverCount}</strong>)
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleResolveConflictMerge()}
                    className="min-h-[38px] rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    {copy.common.accountSync.mergeGuestBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleResolveConflictKeepServer()}
                    className="min-h-[38px] rounded-xl border border-white/15 bg-white/[0.05] px-3.5 text-xs font-semibold text-slate-100 hover:bg-white/[0.1]"
                  >
                    {copy.common.accountSync.keepServerBtn}
                  </button>
                </div>
              </div>
            </div>
          )}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'home' && (
                <HomeHub
                  language={settings.language}
                  currency={settings.currency}
                  tasks={tasks}
                  habits={habits}
                  expenses={expenses}
                  reminders={reminders}
                  playerStats={playerStats}
                  onNavigateTab={setActiveTab}
                  onLaunchAI={(mode) => {
                    setAiLaunchMode(mode);
                    setActiveTab('ai');
                  }}
                  onLaunchPlay={(sub) => {
                    setPlayLaunchSubTab(sub);
                    setActiveTab('play');
                  }}
                  onLaunchDaily={(sub) => {
                    setDailyLaunchSubTab(sub);
                    setActiveTab('daily');
                  }}
                  onDismissReminder={handleDismissReminder}
                />
              )}

              {activeTab === 'ai' && (
                <ZindagiAI
                  language={settings.language}
                  initialMode={aiLaunchMode}
                  threads={aiThreads}
                  onSetThreads={handleSetAiThreads}
                  onAddTasksFromPlan={handleAddTasksFromPlan}
                  onOpenDailyTasks={() => {
                    setDailyLaunchSubTab('tasks');
                    setActiveTab('daily');
                  }}
                />
              )}

              {activeTab === 'play' && (
                <ZindagiPlay
                  language={settings.language}
                  initialSubTab={playLaunchSubTab}
                  playerStats={playerStats}
                  onRecordGame={handleRecordGame}
                  isCloudVerifiedUser={Boolean(authUser?.emailVerified)}
                  authUid={authUser?.id ?? null}
                />
              )}

              {activeTab === 'daily' && (
                <ZindagiDaily
                  language={settings.language}
                  currency={settings.currency}
                  initialSubTab={dailyLaunchSubTab}
                  tasks={tasks}
                  onSetTasks={handleSetTasks}
                  habits={habits}
                  onSetHabits={handleSetHabits}
                  expenses={expenses}
                  onSetExpenses={handleSetExpenses}
                  notes={notes}
                  onSetNotes={handleSetNotes}
                  reminders={reminders}
                  onSetReminders={handleSetReminders}
                  onDismissReminder={handleDismissReminder}
                  browserNotifications={settings.browserNotifications}
                  onEnableBrowserNotifications={handleEnableBrowserNotifications}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-4 items-center border-t border-white/[0.08] bg-[#070B14]/95 pb-safe backdrop-blur-md md:hidden"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? 'text-indigo-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.icon}
              <span className="truncate max-w-[78px]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Global Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed top-16 right-4 z-50 rounded-xl border border-indigo-400/30 bg-[#0D1426]/95 px-4 py-2.5 text-xs font-semibold text-indigo-100 shadow-xl backdrop-blur-md"
        >
          {toastMessage}
        </div>
      )}

      <OfflineIndicator language={settings.language} />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        playerName={playerStats.playerName}
        onUpdatePlayerName={handleUpdatePlayerName}
        onExportData={handleExportData}
        onImportData={handleImportData}
        onResetAllData={handleResetAllData}
        authUser={authUser}
        storageStatus={storageStatus}
        isSyncing={isSyncing}
        existingRecordCount={countWorkspaceRecords({
          tasks,
          habits,
          expenses,
          notes,
          reminders,
          aiThreads,
          playerStats,
        })}
        pendingSyncConflict={pendingSyncConflict}
        onResolveConflictMerge={handleResolveConflictMerge}
        onResolveConflictKeepServer={handleResolveConflictKeepServer}
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleRedirectSignIn={handleGoogleRedirectSignIn}
        onLogout={handleLogout}
        onDeleteAccount={handleDeleteAccount}
        onSyncNow={refreshFromServer}
      />
    </div>
  );
}
