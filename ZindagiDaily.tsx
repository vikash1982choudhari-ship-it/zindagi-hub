import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Download,
  Edit3,
  Flame,
  LayoutDashboard,
  ListChecks,
  NotebookPen,
  Pin,
  Plus,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import { t } from '../data/translations';
import type {
  CurrencyCode,
  DailySubTab,
  ExpenseCategory,
  ExpenseItem,
  ExpenseType,
  HabitItem,
  Language,
  NoteCategory,
  NoteItem,
  ReminderItem,
  ReminderRepeat,
  TaskCategory,
  TaskItem,
  TaskPriority,
} from '../types';
import {
  computeHabitStreak,
  formatCurrency,
  formatReadableDate,
  getLast7Days,
  getTodayStr,
} from '../utils/format';

interface ZindagiDailyProps {
  language: Language;
  currency: CurrencyCode;
  initialSubTab?: DailySubTab;
  tasks: TaskItem[];
  onSetTasks: React.Dispatch<React.SetStateAction<TaskItem[]>>;
  habits: HabitItem[];
  onSetHabits: React.Dispatch<React.SetStateAction<HabitItem[]>>;
  expenses: ExpenseItem[];
  onSetExpenses: React.Dispatch<React.SetStateAction<ExpenseItem[]>>;
  notes: NoteItem[];
  onSetNotes: React.Dispatch<React.SetStateAction<NoteItem[]>>;
  reminders: ReminderItem[];
  onSetReminders: React.Dispatch<React.SetStateAction<ReminderItem[]>>;
  onDismissReminder: (id: string) => void;
  browserNotifications: boolean;
  onEnableBrowserNotifications: () => Promise<void>;
}

const ProgressRing: React.FC<{ percent: number; colorClass: string; label: string }> = ({
  percent,
  colorClass,
  label,
}) => {
  const clamped = Math.min(100, Math.max(0, percent));
  const r = 28;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
      <svg className="h-20 w-20 -rotate-90" viewBox="0 0 72 72" aria-label={label}>
        <circle cx="36" cy="36" r={r} strokeWidth="6" className="fill-none stroke-white/10" />
        <circle
          cx="36"
          cy="36"
          r={r}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className={`fill-none transition-all duration-300 ${colorClass}`}
        />
      </svg>
      <span className="absolute text-sm font-bold text-white tabular-nums">{clamped}%</span>
    </div>
  );
};

export const ZindagiDaily: React.FC<ZindagiDailyProps> = ({
  language,
  currency,
  initialSubTab = 'dashboard',
  tasks,
  onSetTasks,
  habits,
  onSetHabits,
  expenses,
  onSetExpenses,
  notes,
  onSetNotes,
  reminders,
  onSetReminders,
  onDismissReminder,
  browserNotifications,
  onEnableBrowserNotifications,
}) => {
  const copy = t(language).daily;
  const common = t(language).common;
  const today = getTodayStr();
  const last7Days = useMemo(() => getLast7Days(), []);

  const [subTab, setSubTab] = useState<DailySubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  // Task form & filter state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskCategory, setTaskCategory] = useState<TaskCategory>('personal');
  const [taskDue, setTaskDue] = useState(today);
  const [taskError, setTaskError] = useState('');
  const [taskFilter, setTaskFilter] = useState<'all' | 'today' | 'pending' | 'completed'>('all');
  const [taskSearch, setTaskSearch] = useState('');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskTitle, setEditingTaskTitle] = useState('');

  // Habit form & edit state
  const [habitName, setHabitName] = useState('');
  const [habitTarget, setHabitTarget] = useState(5);
  const [habitError, setHabitError] = useState('');
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [editingHabitName, setEditingHabitName] = useState('');

  // Expense form & filter state
  const [expType, setExpType] = useState<ExpenseType>('expense');
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('food');
  const [expNote, setExpNote] = useState('');
  const [expDate, setExpDate] = useState(today);
  const [expError, setExpError] = useState('');
  const [expMonth, setExpMonth] = useState(today.slice(0, 7));
  const [expShowAllMonths, setExpShowAllMonths] = useState(false);
  const [expFilterType, setExpFilterType] = useState<'all' | ExpenseType>('all');

  // Notes form & filter state
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteCat, setNoteCat] = useState<NoteCategory>('quick');
  const [noteError, setNoteError] = useState('');
  const [noteSearch, setNoteSearch] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  // Reminders form state
  const [remTitle, setRemTitle] = useState('');
  const [remDateTime, setRemDateTime] = useState(() => {
    const d = new Date(Date.now() + 3600 * 1000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [remRepeat, setRemRepeat] = useState<ReminderRepeat>('once');
  const [remError, setRemError] = useState('');

  // Dashboard stats
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((item) => item.completed).length;
  const taskPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const habitsCheckedToday = habits.filter((h) => h.completedDates.includes(today)).length;
  const habitPercent = habits.length > 0 ? Math.round((habitsCheckedToday / habits.length) * 100) : 0;

  const scopedExpenses = useMemo(
    () => (expShowAllMonths ? expenses : expenses.filter((e) => e.date.startsWith(expMonth))),
    [expenses, expMonth, expShowAllMonths]
  );

  const visibleExpenses = useMemo(
    () =>
      expFilterType === 'all'
        ? scopedExpenses
        : scopedExpenses.filter((e) => e.type === expFilterType),
    [scopedExpenses, expFilterType]
  );

  const monthIncome = scopedExpenses
    .filter((e) => e.type === 'income')
    .reduce((sum, e) => sum + e.amount, 0);
  const monthExpenseTotal = scopedExpenses
    .filter((e) => e.type === 'expense')
    .reduce((sum, e) => sum + e.amount, 0);
  const netBalance = monthIncome - monthExpenseTotal;

  const expenseBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    scopedExpenses
      .filter((e) => e.type === 'expense')
      .forEach((e) => {
        map[e.category] = (map[e.category] || 0) + e.amount;
      });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, amount]) => ({
        category: cat as ExpenseCategory,
        amount,
        pct: monthExpenseTotal > 0 ? Math.round((amount / monthExpenseTotal) * 100) : 0,
      }));
  }, [scopedExpenses, monthExpenseTotal]);

  const nowIsoLocal = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  })();
  const dueReminders = reminders.filter((r) => r.active && r.dateTime <= nowIsoLocal);

  // Handlers: Tasks
  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = taskTitle.trim().slice(0, 160);
    if (cleaned.length < 2) {
      setTaskError(copy.tasks.validationTitle);
      return;
    }
    setTaskError('');
    const validDue = /^\d{4}-\d{2}-\d{2}$/.test(taskDue) ? taskDue : today;
    const newTask: TaskItem = {
      id: `tsk-${Date.now()}`,
      title: cleaned,
      priority: taskPriority,
      category: taskCategory,
      dueDate: validDue,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    onSetTasks((prev) => [newTask, ...prev]);
    setTaskTitle('');
  };

  const filteredTasks = tasks.filter((item) => {
    if (taskFilter === 'today' && item.dueDate !== today) return false;
    if (taskFilter === 'pending' && item.completed) return false;
    if (taskFilter === 'completed' && !item.completed) return false;
    if (taskSearch.trim()) {
      return item.title.toLowerCase().includes(taskSearch.trim().toLowerCase());
    }
    return true;
  });

  // Handlers: Habits
  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = habitName.trim().slice(0, 120);
    if (cleaned.length < 2) {
      setHabitError(copy.habits.validationName);
      return;
    }
    setHabitError('');
    const newHabit: HabitItem = {
      id: `hab-${Date.now()}`,
      name: cleaned,
      targetDaysPerWeek: Math.min(7, Math.max(1, habitTarget)),
      completedDates: [],
      createdAt: new Date().toISOString(),
    };
    onSetHabits((prev) => [newHabit, ...prev]);
    setHabitName('');
  };

  const toggleHabitDay = (habitId: string, dateStr: string) => {
    onSetHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.completedDates.includes(dateStr);
        return {
          ...h,
          completedDates: exists
            ? h.completedDates.filter((d) => d !== dateStr)
            : [...h.completedDates, dateStr],
        };
      })
    );
  };

  // Handlers: Expenses
  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(expAmount);
    if (!Number.isFinite(numeric) || numeric <= 0 || numeric > 1_000_000_000) {
      setExpError(copy.expenses.validationAmount);
      return;
    }
    setExpError('');
    const actualCategory = expType === 'income' && expCategory === 'food' ? 'salary' : expCategory;
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(expDate) ? expDate : today;
    const newExp: ExpenseItem = {
      id: `exp-${Date.now()}`,
      type: expType,
      amount: Math.round(numeric * 100) / 100,
      category: actualCategory,
      note: (expNote.trim() || copy.expenses.categories[actualCategory]).slice(0, 200),
      date: validDate,
      createdAt: new Date().toISOString(),
    };
    onSetExpenses((prev) => [newExp, ...prev]);
    setExpAmount('');
    setExpNote('');
  };

  const handleExportCsv = () => {
    const sanitizeCsvCell = (raw: string | number): string => {
      const str = String(raw ?? '').replace(/\r?\n/g, ' ');
      const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const header = 'Date,Type,Category,Amount,Note\n';
    const rows = visibleExpenses
      .map(
        (e) =>
          [
            sanitizeCsvCell(e.date),
            sanitizeCsvCell(e.type),
            sanitizeCsvCell(e.category),
            sanitizeCsvCell(e.amount),
            sanitizeCsvCell(e.note),
          ].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zindagi-expenses-${expShowAllMonths ? 'all' : expMonth}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Handlers: Notes
  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = noteTitle.trim().slice(0, 120);
    const cleanBody = noteBody.trim().slice(0, 8000);
    if (!cleanTitle && !cleanBody) {
      setNoteError(copy.notes.validation);
      return;
    }
    setNoteError('');

    if (editingNoteId) {
      onSetNotes((prev) =>
        prev.map((n) =>
          n.id === editingNoteId
            ? {
                ...n,
                title: cleanTitle || cleanBody.slice(0, 32),
                content: cleanBody,
                category: noteCat,
                updatedAt: new Date().toISOString(),
              }
            : n
        )
      );
      setEditingNoteId(null);
    } else {
      const newNote: NoteItem = {
        id: `not-${Date.now()}`,
        title: cleanTitle || cleanBody.slice(0, 32),
        content: cleanBody,
        category: noteCat,
        pinned: false,
        updatedAt: new Date().toISOString(),
      };
      onSetNotes((prev) => [newNote, ...prev]);
    }
    setNoteTitle('');
    setNoteBody('');
  };

  const filteredNotes = [...notes]
    .filter((n) => {
      if (!noteSearch.trim()) return true;
      const q = noteSearch.trim().toLowerCase();
      return n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));

  // Handlers: Reminders
  const handleAddReminder = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = remTitle.trim().slice(0, 140);
    if (cleanTitle.length < 2 || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(remDateTime)) {
      setRemError(copy.reminders.validation);
      return;
    }
    setRemError('');
    const newRem: ReminderItem = {
      id: `rem-${Date.now()}`,
      title: cleanTitle,
      dateTime: remDateTime.slice(0, 16),
      repeat: remRepeat,
      active: true,
    };
    onSetReminders((prev) => [newRem, ...prev]);
    setRemTitle('');
  };

  const subTabs: Array<{ id: DailySubTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: copy.tabs.dashboard, icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'tasks', label: copy.tabs.tasks, icon: <ListChecks className="h-4 w-4" /> },
    { id: 'habits', label: copy.tabs.habits, icon: <Flame className="h-4 w-4" /> },
    { id: 'expenses', label: copy.tabs.expenses, icon: <Wallet className="h-4 w-4" /> },
    { id: 'notes', label: copy.tabs.notes, icon: <NotebookPen className="h-4 w-4" /> },
    { id: 'reminders', label: copy.tabs.reminders, icon: <Bell className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5">
        <h1 className="text-2xl font-bold text-white">{copy.title}</h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-400">{copy.subtitle}</p>
      </div>

      {/* Due Reminder Alert Banner */}
      {dueReminders.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-400/35 bg-indigo-500/15 p-4"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Bell className="h-5 w-5 shrink-0 text-indigo-300" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-indigo-200">{copy.reminders.dueNow}</p>
              <p className="truncate text-sm font-medium text-white">
                {dueReminders[0].title} · {dueReminders[0].dateTime.replace('T', ' ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDismissReminder(dueReminders[0].id)}
            className="min-h-[38px] rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-500 shrink-0"
          >
            {copy.reminders.dismiss}
          </button>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {subTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === tab.id
                ? 'bg-indigo-600 text-white'
                : 'border border-white/10 bg-[#0D1426] text-slate-300 hover:bg-white/[0.07] hover:text-white'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* 1. DASHBOARD */}
      {subTab === 'dashboard' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <button
              type="button"
              onClick={() => setSubTab('tasks')}
              className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 text-left hover:border-indigo-400/35 transition-colors"
            >
              <div>
                <p className="text-xs text-slate-400">{copy.tabs.tasks}</p>
                <p className="mt-1 text-2xl font-bold text-white tabular-nums">
                  {completedTasks}/{totalTasks}
                </p>
                <p className="mt-1 text-xs text-indigo-300">
                  {language === 'hi' ? 'पूर्ण कार्य दर' : 'Completion rate'}
                </p>
              </div>
              <ProgressRing percent={taskPercent} colorClass="stroke-indigo-400" label="Tasks" />
            </button>

            <button
              type="button"
              onClick={() => setSubTab('habits')}
              className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 text-left hover:border-blue-400/35 transition-colors"
            >
              <div>
                <p className="text-xs text-slate-400">{copy.tabs.habits}</p>
                <p className="mt-1 text-2xl font-bold text-white tabular-nums">
                  {habitsCheckedToday}/{habits.length}
                </p>
                <p className="mt-1 text-xs text-blue-300">
                  {language === 'hi' ? 'आज की आदतें' : 'Checked today'}
                </p>
              </div>
              <ProgressRing percent={habitPercent} colorClass="stroke-blue-400" label="Habits" />
            </button>

            <button
              type="button"
              onClick={() => setSubTab('expenses')}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 text-left hover:border-purple-400/35 transition-colors"
            >
              <p className="text-xs text-slate-400">
                {copy.expenses.netBalance} ({expShowAllMonths ? common.all : expMonth})
              </p>
              <p
                className={`mt-1 text-2xl font-bold tabular-nums ${
                  netBalance >= 0 ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {formatCurrency(netBalance, currency)}
              </p>
              <p className="mt-2 text-xs text-slate-400 tabular-nums">
                +{formatCurrency(monthIncome, currency)} · −{formatCurrency(monthExpenseTotal, currency)}
              </p>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Expense Category Breakdown */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">
                  {language === 'hi' ? 'मासिक खर्च श्रेणीवार' : 'Monthly Spending Breakdown'}
                </h2>
                <button
                  type="button"
                  onClick={() => setSubTab('expenses')}
                  className="text-xs font-medium text-indigo-300 hover:text-indigo-200"
                >
                  {common.add} →
                </button>
              </div>
              {expenseBreakdown.length === 0 ? (
                <p className="mt-4 text-sm text-slate-400">{copy.expenses.empty}</p>
              ) : (
                <div className="mt-4 space-y-3.5">
                  {expenseBreakdown.map((item) => (
                    <div key={item.category} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="font-medium text-slate-200">
                          {copy.expenses.categories[item.category]}
                        </span>
                        <span className="text-slate-300">
                          {formatCurrency(item.amount, currency)} ({item.pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-purple-500"
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Notes & Reminders Summary */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">
                  {language === 'hi' ? 'हाल के नोट्स और रिमाइंडर' : 'Recent Notes & Reminders'}
                </h2>
                <button
                  type="button"
                  onClick={() => setSubTab('notes')}
                  className="text-xs font-medium text-indigo-300 hover:text-indigo-200"
                >
                  {copy.tabs.notes} →
                </button>
              </div>
              {notes.length === 0 && reminders.length === 0 ? (
                <p className="text-sm text-slate-400">
                  {language === 'hi'
                    ? 'अभी कोई नोट या रिमाइंडर नहीं है।'
                    : 'No notes or reminders captured yet.'}
                </p>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {notes.slice(0, 3).map((n) => (
                    <div key={n.id} className="py-2.5 first:pt-0">
                      <p className="truncate text-sm font-medium text-white">{n.title}</p>
                      <p className="truncate text-xs text-slate-400">{n.content}</p>
                    </div>
                  ))}
                  {reminders
                    .filter((r) => r.active)
                    .slice(0, 2)
                    .map((r) => (
                      <div key={r.id} className="flex items-center justify-between gap-2 py-2.5 last:pb-0">
                        <span className="truncate text-sm text-indigo-200">{r.title}</span>
                        <span className="text-xs text-slate-400 tabular-nums shrink-0">
                          {r.dateTime.replace('T', ' ')}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. TASKS */}
      {subTab === 'tasks' && (
        <div className="space-y-5">
          <form
            onSubmit={handleAddTask}
            className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 space-y-3"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
              <input
                type="text"
                maxLength={160}
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder={copy.tasks.titlePlaceholder}
                aria-label={copy.tasks.titlePlaceholder}
                className="min-h-[44px] sm:col-span-2 lg:col-span-5 rounded-xl border border-white/10 bg-[#070B14] px-3.5 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
              />
              <select
                aria-label={copy.tasks.priority}
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                className="min-h-[44px] lg:col-span-2 rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-indigo-400 focus:outline-none"
              >
                <option value="high">{copy.tasks.priorities.high}</option>
                <option value="medium">{copy.tasks.priorities.medium}</option>
                <option value="low">{copy.tasks.priorities.low}</option>
              </select>
              <select
                aria-label={copy.tasks.category}
                value={taskCategory}
                onChange={(e) => setTaskCategory(e.target.value as TaskCategory)}
                className="min-h-[44px] lg:col-span-2 rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-indigo-400 focus:outline-none"
              >
                <option value="work">{copy.tasks.categories.work}</option>
                <option value="personal">{copy.tasks.categories.personal}</option>
                <option value="health">{copy.tasks.categories.health}</option>
                <option value="study">{copy.tasks.categories.study}</option>
              </select>
              <input
                type="date"
                aria-label={copy.tasks.dueDate}
                value={taskDue}
                onChange={(e) => setTaskDue(e.target.value)}
                className="min-h-[44px] w-full min-w-0 lg:col-span-2 rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-indigo-400 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] lg:col-span-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{common.add}</span>
              </button>
            </div>
            {taskError && <p className="text-xs text-rose-400">{taskError}</p>}
          </form>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'today', 'pending', 'completed'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setTaskFilter(f)}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                      taskFilter === f
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                    }`}
                  >
                    {common[f]}
                  </button>
                ))}
              </div>
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  placeholder={common.search}
                  className="min-h-[38px] w-full rounded-xl border border-white/10 bg-[#070B14] pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
                />
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">{copy.tasks.empty}</p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {filteredTasks.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          onSetTasks((prev) =>
                            prev.map((tItem) =>
                              tItem.id === item.id ? { ...tItem, completed: !tItem.completed } : tItem
                            )
                          )
                        }
                        aria-label={item.title}
                        className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-indigo-300 hover:bg-white/5"
                      >
                        {item.completed ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                        ) : (
                          <Circle className="h-5 w-5 text-slate-400" />
                        )}
                      </button>

                      {editingTaskId === item.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const trimmed = editingTaskTitle.trim().slice(0, 160);
                            if (trimmed.length >= 2) {
                              onSetTasks((prev) =>
                                prev.map((tItem) =>
                                  tItem.id === item.id
                                    ? { ...tItem, title: trimmed }
                                    : tItem
                                )
                              );
                            }
                            setEditingTaskId(null);
                          }}
                          className="flex flex-1 gap-2"
                        >
                          <input
                            type="text"
                            maxLength={160}
                            value={editingTaskTitle}
                            onChange={(e) => setEditingTaskTitle(e.target.value)}
                            className="min-h-[36px] flex-1 rounded-lg border border-indigo-400/50 bg-[#070B14] px-2.5 text-sm text-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="min-h-[36px] rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white"
                          >
                            {common.save}
                          </button>
                        </form>
                      ) : (
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-medium ${
                              item.completed ? 'line-through text-slate-500' : 'text-slate-100'
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                            {copy.tasks.categories[item.category]} ·{' '}
                            <span
                              className={
                                item.priority === 'high'
                                  ? 'text-rose-300'
                                  : item.priority === 'medium'
                                    ? 'text-amber-300'
                                    : 'text-slate-400'
                              }
                            >
                              {copy.tasks.priorities[item.priority]}
                            </span>{' '}
                            · {formatReadableDate(item.dueDate, language)}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTaskId(item.id);
                          setEditingTaskTitle(item.title);
                        }}
                        aria-label={common.edit}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSetTasks((prev) => prev.filter((tItem) => tItem.id !== item.id))
                        }
                        aria-label={common.delete}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. HABITS */}
      {subTab === 'habits' && (
        <div className="space-y-5">
          <form
            onSubmit={handleAddHabit}
            className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 space-y-3"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <input
                type="text"
                maxLength={120}
                value={habitName}
                onChange={(e) => setHabitName(e.target.value)}
                placeholder={copy.habits.placeholder}
                aria-label={copy.habits.addHabit}
                className="min-h-[44px] sm:col-span-6 rounded-xl border border-white/10 bg-[#070B14] px-3.5 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
              />
              <select
                aria-label={copy.habits.target}
                value={habitTarget}
                onChange={(e) => setHabitTarget(Number(e.target.value))}
                className="min-h-[44px] sm:col-span-3 rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-indigo-400 focus:outline-none"
              >
                {[3, 4, 5, 6, 7].map((d) => (
                  <option key={d} value={d}>
                    {d} {copy.habits.days}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex min-h-[44px] sm:col-span-3 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{copy.habits.addHabit}</span>
              </button>
            </div>
            {habitError && <p className="text-xs text-rose-400">{habitError}</p>}
          </form>

          {habits.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-8 text-center text-sm text-slate-400">
              {copy.habits.empty}
            </div>
          ) : (
            <div className="space-y-3">
              {habits.map((h) => {
                const { current, best } = computeHabitStreak(h.completedDates);
                return (
                  <div
                    key={h.id}
                    className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      {editingHabitId === h.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const trimmed = editingHabitName.trim().slice(0, 120);
                            if (trimmed.length >= 2) {
                              onSetHabits((prev) =>
                                prev.map((item) =>
                                  item.id === h.id
                                    ? { ...item, name: trimmed }
                                    : item
                                )
                              );
                            }
                            setEditingHabitId(null);
                          }}
                          className="flex items-center gap-2 max-w-sm"
                        >
                          <input
                            type="text"
                            maxLength={120}
                            value={editingHabitName}
                            onChange={(e) => setEditingHabitName(e.target.value)}
                            className="min-h-[38px] flex-1 rounded-lg border border-blue-400/50 bg-[#070B14] px-2.5 text-sm text-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="min-h-[38px] rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white"
                          >
                            {common.save}
                          </button>
                        </form>
                      ) : (
                        <h3 className="truncate text-base font-semibold text-white">{h.name}</h3>
                      )}
                      <p className="mt-1 text-xs text-slate-400 tabular-nums">
                        {copy.habits.streak}:{' '}
                        <span className="font-semibold text-blue-300">
                          {current} {copy.habits.days}
                        </span>{' '}
                        · {copy.habits.best}: {best} {copy.habits.days}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {last7Days.map((day) => {
                        const done = h.completedDates.includes(day.date);
                        return (
                          <button
                            key={day.date}
                            type="button"
                            onClick={() => toggleHabitDay(h.id, day.date)}
                            className={`flex min-h-[48px] min-w-[44px] flex-col items-center justify-center rounded-xl border px-2 text-xs transition-colors ${
                              done
                                ? 'border-blue-400/50 bg-blue-600 text-white'
                                : 'border-white/10 bg-[#070B14] text-slate-400 hover:border-white/25 hover:text-white'
                            }`}
                          >
                            <span className="text-[10px]">{day.shortLabel}</span>
                            <span className="font-semibold tabular-nums">{day.dayNum}</span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingHabitId(h.id);
                          setEditingHabitName(h.name);
                        }}
                        aria-label={common.edit}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-white"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetHabits((prev) => prev.filter((item) => item.id !== h.id))}
                        aria-label={common.delete}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. EXPENSES */}
      {subTab === 'expenses' && (
        <div className="space-y-5">
          {/* Totals + Month Filter */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-4">
              <p className="text-xs text-slate-400">{copy.expenses.totalIncome}</p>
              <p className="mt-1 text-xl font-bold text-emerald-300 tabular-nums">
                {formatCurrency(monthIncome, currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-4">
              <p className="text-xs text-slate-400">{copy.expenses.totalExpense}</p>
              <p className="mt-1 text-xl font-bold text-rose-300 tabular-nums">
                {formatCurrency(monthExpenseTotal, currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-4">
              <p className="text-xs text-slate-400">{copy.expenses.netBalance}</p>
              <p
                className={`mt-1 text-xl font-bold tabular-nums ${
                  netBalance >= 0 ? 'text-blue-300' : 'text-rose-300'
                }`}
              >
                {formatCurrency(netBalance, currency)}
              </p>
            </div>
            <div className="flex flex-col justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#0D1426] p-4">
              <div className="flex items-center gap-2">
                <input
                  type="month"
                  aria-label="Filter month"
                  disabled={expShowAllMonths}
                  value={expMonth}
                  onChange={(e) => setExpMonth(e.target.value)}
                  className="min-h-[36px] w-full min-w-0 flex-1 rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white disabled:opacity-45 focus:border-indigo-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setExpShowAllMonths((v) => !v)}
                  className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap ${
                    expShowAllMonths
                      ? 'bg-indigo-600 text-white'
                      : 'border border-white/10 bg-white/[0.04] text-slate-300'
                  }`}
                >
                  {common.all}
                </button>
              </div>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={visibleExpenses.length === 0}
                className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-slate-200 hover:bg-white/[0.08] disabled:opacity-45"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.expenses.exportCsv}</span>
              </button>
            </div>
          </div>

          <form
            onSubmit={handleAddExpense}
            className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 space-y-3"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
              <div className="grid grid-cols-2 lg:col-span-3 rounded-xl border border-white/10 bg-[#070B14] p-1">
                {(['expense', 'income'] as ExpenseType[]).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setExpType(tp)}
                    className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                      expType === tp
                        ? tp === 'expense'
                          ? 'bg-rose-600 text-white'
                          : 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {copy.expenses[tp]}
                  </button>
                ))}
              </div>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max="1000000000"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder={copy.expenses.amount}
                aria-label={copy.expenses.amount}
                className="min-h-[44px] lg:col-span-2 rounded-xl border border-white/10 bg-[#070B14] px-3 text-sm text-white placeholder-slate-500 font-mono-num focus:border-indigo-400 focus:outline-none"
              />
              <select
                aria-label={copy.expenses.category}
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                className="min-h-[44px] lg:col-span-2 rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-indigo-400 focus:outline-none"
              >
                {Object.entries(copy.expenses.categories).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                maxLength={200}
                value={expNote}
                onChange={(e) => setExpNote(e.target.value)}
                placeholder={copy.expenses.notePlaceholder}
                aria-label={copy.expenses.note}
                className="min-h-[44px] sm:col-span-2 lg:col-span-2 rounded-xl border border-white/10 bg-[#070B14] px-3.5 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
              />
              <input
                type="date"
                aria-label={copy.expenses.date}
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="min-h-[44px] w-full min-w-0 lg:col-span-2 rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-indigo-400 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] lg:col-span-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{common.add}</span>
              </button>
            </div>
            {expError && <p className="text-xs text-rose-400">{expError}</p>}
          </form>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'expense', 'income'] as const).map((tp) => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setExpFilterType(tp)}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                    expFilterType === tp
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {tp === 'all' ? common.all : copy.expenses[tp]}
                </button>
              ))}
            </div>

            {visibleExpenses.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">{copy.expenses.empty}</p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {visibleExpenses.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{item.note}</p>
                      <p className="text-xs text-slate-400 tabular-nums">
                        {copy.expenses.categories[item.category]} ·{' '}
                        {formatReadableDate(item.date, language)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`text-sm font-bold font-mono-num ${
                          item.type === 'income' ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {item.type === 'income' ? '+' : '−'}
                        {formatCurrency(item.amount, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onSetExpenses((prev) => prev.filter((ex) => ex.id !== item.id))
                        }
                        aria-label={common.delete}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. NOTES */}
      {subTab === 'notes' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[360px_1fr] lg:items-start">
          <form
            onSubmit={handleSaveNote}
            className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                {editingNoteId ? common.edit : copy.notes.addNote}
              </h2>
              {editingNoteId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingNoteId(null);
                    setNoteTitle('');
                    setNoteBody('');
                  }}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  {common.cancel}
                </button>
              )}
            </div>
            <input
              type="text"
              maxLength={120}
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder={copy.notes.titlePlaceholder}
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#070B14] px-3.5 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
            />
            <select
              aria-label="Note category"
              value={noteCat}
              onChange={(e) => setNoteCat(e.target.value as NoteCategory)}
              className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-indigo-400 focus:outline-none"
            >
              {Object.entries(copy.notes.categories).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
            <textarea
              rows={5}
              maxLength={8000}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder={copy.notes.bodyPlaceholder}
              className="w-full rounded-xl border border-white/10 bg-[#070B14] p-3.5 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
            />
            {noteError && <p className="text-xs text-rose-400">{noteError}</p>}
            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{common.save}</span>
            </button>
          </form>

          <div className="space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                value={noteSearch}
                onChange={(e) => setNoteSearch(e.target.value)}
                placeholder={common.search}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0D1426] pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            {filteredNotes.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-8 text-center text-sm text-slate-400">
                {copy.notes.empty}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filteredNotes.map((n) => {
                  const words = n.content.trim() ? n.content.trim().split(/\s+/).length : 0;
                  return (
                    <div
                      key={n.id}
                      className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-semibold text-white">{n.title}</h3>
                          <button
                            type="button"
                            onClick={() =>
                              onSetNotes((prev) =>
                                prev.map((item) =>
                                  item.id === n.id ? { ...item, pinned: !item.pinned } : item
                                )
                              )
                            }
                            aria-label={n.pinned ? copy.notes.unpin : copy.notes.pin}
                            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              n.pinned
                                ? 'bg-indigo-500/20 text-indigo-300'
                                : 'text-slate-500 hover:bg-white/5 hover:text-white'
                            }`}
                          >
                            <Pin className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap text-sm text-slate-300 line-clamp-4 leading-relaxed">
                          {n.content}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-xs text-slate-400">
                        <span>
                          {copy.notes.categories[n.category]} · {words} {copy.notes.words}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(n.id);
                              setNoteTitle(n.title);
                              setNoteBody(n.content);
                              setNoteCat(n.category);
                            }}
                            aria-label={common.edit}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/5 hover:text-white"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onSetNotes((prev) => prev.filter((item) => item.id !== n.id))
                            }
                            aria-label={common.delete}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-rose-500/15 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. REMINDERS */}
      {subTab === 'reminders' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Calendar className="h-5 w-5 text-indigo-300" aria-hidden="true" />
                <span className="text-sm font-medium text-slate-200">
                  {language === 'hi'
                    ? 'ब्राउज़र अलर्ट अनुमति के साथ समय पर सूचना पाएं'
                    : 'Get timely desktop/mobile notifications for due reminders'}
                </span>
              </div>
              <button
                type="button"
                onClick={onEnableBrowserNotifications}
                className={`min-h-[40px] rounded-xl px-4 text-xs font-semibold transition-colors ${
                  browserNotifications
                    ? 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-200'
                    : 'bg-indigo-600 text-white hover:bg-indigo-500'
                }`}
              >
                {browserNotifications
                  ? copy.reminders.browserEnabled
                  : copy.reminders.enableBrowser}
              </button>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {copy.reminders.limitationNote}
            </p>
          </div>

          <form
            onSubmit={handleAddReminder}
            className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 space-y-3"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
              <input
                type="text"
                maxLength={140}
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder={copy.reminders.titlePlaceholder}
                aria-label={copy.reminders.addReminder}
                className="min-h-[44px] sm:col-span-2 lg:col-span-5 rounded-xl border border-white/10 bg-[#070B14] px-3.5 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
              />
              <input
                type="datetime-local"
                aria-label={copy.reminders.dateTime}
                value={remDateTime}
                onChange={(e) => setRemDateTime(e.target.value)}
                className="min-h-[44px] w-full min-w-0 lg:col-span-4 rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-indigo-400 focus:outline-none"
              />
              <select
                aria-label={copy.reminders.repeat}
                value={remRepeat}
                onChange={(e) => setRemRepeat(e.target.value as ReminderRepeat)}
                className="min-h-[44px] lg:col-span-2 rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-indigo-400 focus:outline-none"
              >
                <option value="once">{copy.reminders.repeats.once}</option>
                <option value="daily">{copy.reminders.repeats.daily}</option>
                <option value="weekly">{copy.reminders.repeats.weekly}</option>
              </select>
              <button
                type="submit"
                className="inline-flex min-h-[44px] sm:col-span-2 lg:col-span-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{common.add}</span>
              </button>
            </div>
            {remError && <p className="text-xs text-rose-400">{remError}</p>}
          </form>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5">
            {reminders.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">{copy.reminders.empty}</p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {reminders.map((rem) => (
                  <div
                    key={rem.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p
                        className={`truncate text-sm font-medium ${
                          rem.active ? 'text-white' : 'line-through text-slate-500'
                        }`}
                      >
                        {rem.title}
                      </p>
                      <p className="text-xs text-slate-400 tabular-nums">
                        {rem.dateTime.replace('T', ' · ')} · {copy.reminders.repeats[rem.repeat]}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onSetReminders((prev) =>
                            prev.map((r) => (r.id === rem.id ? { ...r, active: !r.active } : r))
                          )
                        }
                        className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold ${
                          rem.active
                            ? 'bg-indigo-500/20 text-indigo-200'
                            : 'bg-white/[0.04] text-slate-400'
                        }`}
                      >
                        {rem.active
                          ? language === 'hi'
                            ? 'सक्रिय'
                            : 'Active'
                          : language === 'hi'
                            ? 'बंद'
                            : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSetReminders((prev) => prev.filter((r) => r.id !== rem.id))
                        }
                        aria-label={common.delete}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
