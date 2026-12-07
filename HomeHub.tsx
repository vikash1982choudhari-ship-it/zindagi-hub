import React from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Bot,
  CalendarCheck,
  CheckCircle2,
  Gamepad2,
  Languages,
  Plus,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type {
  AIMode,
  CurrencyCode,
  DailySubTab,
  ExpenseItem,
  HabitItem,
  Language,
  MainTab,
  PlayerStats,
  PlaySubTab,
  ReminderItem,
  TaskItem,
} from '../types';
import { t } from '../data/translations';
import { formatCurrency, getTodayStr } from '../utils/format';

interface HomeHubProps {
  language: Language;
  currency: CurrencyCode;
  tasks: TaskItem[];
  habits: HabitItem[];
  expenses: ExpenseItem[];
  reminders: ReminderItem[];
  playerStats: PlayerStats;
  onNavigateTab: (tab: MainTab) => void;
  onLaunchAI: (mode: AIMode) => void;
  onLaunchPlay: (subTab: PlaySubTab) => void;
  onLaunchDaily: (subTab: DailySubTab) => void;
  onDismissReminder: (id: string) => void;
}

export const HomeHub: React.FC<HomeHubProps> = ({
  language,
  currency,
  tasks,
  habits,
  expenses,
  reminders,
  playerStats,
  onNavigateTab,
  onLaunchAI,
  onLaunchPlay,
  onLaunchDaily,
  onDismissReminder,
}) => {
  const copy = t(language).home;
  const today = getTodayStr();
  const currentMonth = today.slice(0, 7);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? copy.greetingMorning : hour < 17 ? copy.greetingAfternoon : copy.greetingEvening;

  const todayTasks = tasks.filter((item) => item.dueDate === today || !item.completed);
  const completedTodayTasks = tasks.filter((item) => item.completed && item.dueDate === today).length;
  const habitsDoneToday = habits.filter((h) => h.completedDates.includes(today)).length;

  const monthEntries = expenses.filter((e) => e.date.startsWith(currentMonth));
  const monthIncome = monthEntries.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0);
  const monthExpense = monthEntries.filter((e) => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
  const netBalance = monthIncome - monthExpense;

  const activeReminders = reminders
    .filter((r) => r.active)
    .sort((a, b) => a.dateTime.localeCompare(b.dateTime))
    .slice(0, 4);

  const dailyDoneToday = playerStats.lastDailyDate === today;

  return (
    <div className="space-y-8">
      {/* Editorial Hero Section */}
      <section className="rounded-3xl border border-white/[0.08] bg-gradient-to-br from-[#0E162B] via-[#101833] to-[#161538] p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-medium text-indigo-300">
              {playerStats.playerName}
              <span aria-hidden="true" className="mx-2 text-slate-500">·</span>
              {new Date().toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {greeting}, {playerStats.playerName}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed sm:text-base max-w-xl">
              {copy.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onLaunchAI('chat')}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 whitespace-nowrap"
            >
              <Bot className="h-4 w-4" aria-hidden="true" />
              <span>{copy.openAi}</span>
            </button>
            <button
              type="button"
              onClick={() => onLaunchPlay('daily')}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:bg-white/[0.09] whitespace-nowrap"
            >
              <Gamepad2 className="h-4 w-4 text-blue-400" aria-hidden="true" />
              <span>{copy.openPlay}</span>
            </button>
          </div>
        </div>

        {/* 4-Column Pulse KPI Strip */}
        <div className="mt-7 grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-6 lg:grid-cols-4 lg:gap-6">
          <div>
            <p className="text-xs text-slate-400">{copy.tasksDone}</p>
            <p className="mt-1 text-2xl font-bold text-white tabular-nums">
              {completedTodayTasks}
              <span className="text-sm font-normal text-slate-400">/{Math.max(todayTasks.length, completedTodayTasks)}</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">{copy.habitsToday}</p>
            <p className="mt-1 text-2xl font-bold text-white tabular-nums">
              {habitsDoneToday}
              <span className="text-sm font-normal text-slate-400">/{habits.length}</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">{copy.monthlyBalance}</p>
            <p className={`mt-1 text-2xl font-bold tabular-nums ${netBalance >= 0 ? 'text-blue-300' : 'text-rose-300'}`}>
              {formatCurrency(netBalance, currency)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">{copy.dailyStreak}</p>
            <p className="mt-1 text-2xl font-bold text-indigo-300 tabular-nums">
              {playerStats.dailyStreak} {language === 'hi' ? 'दिन' : 'days'}
            </p>
          </div>
        </div>
      </section>

      {/* Three Core Products Grid */}
      <section aria-label={copy.quickActions} className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Zindagi AI Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0D1426] p-6 transition-colors hover:border-indigo-400/30">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
                <Bot className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium text-slate-400">
                {language === 'hi' ? 'हिंदी · English' : 'Hindi · English'}
              </span>
            </div>
            <h2 className="mt-4 text-xl font-semibold text-white">{copy.cardAiTitle}</h2>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">{copy.cardAiDesc}</p>
          </div>

          <div className="mt-6 space-y-2 border-t border-white/[0.07] pt-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onLaunchAI('translator')}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-200 hover:bg-white/[0.08] transition-colors"
              >
                <Languages className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
                <span className="truncate">{copy.shortcutTranslate}</span>
              </button>
              <button
                type="button"
                onClick={() => onLaunchAI('study')}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-200 hover:bg-white/[0.08] transition-colors"
              >
                <BookOpen className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
                <span className="truncate">{copy.shortcutStudy}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('ai')}
              className="inline-flex min-h-[44px] w-full items-center justify-between rounded-xl bg-indigo-600/20 px-4 text-sm font-semibold text-indigo-200 hover:bg-indigo-600/30 transition-colors"
            >
              <span>{copy.openAi}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Zindagi Play Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0D1426] p-6 transition-colors hover:border-blue-400/30">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300">
                <Gamepad2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium text-slate-400 tabular-nums">
                {playerStats.totalXp} XP · {dailyDoneToday ? (language === 'hi' ? 'आज पूर्ण' : 'Daily Done') : (language === 'hi' ? 'चुनौती बाकी' : 'Daily Ready')}
              </span>
            </div>
            <h2 className="mt-4 text-xl font-semibold text-white">{copy.cardPlayTitle}</h2>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">{copy.cardPlayDesc}</p>
          </div>

          <div className="mt-6 space-y-2 border-t border-white/[0.07] pt-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onLaunchPlay('quiz')}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-200 hover:bg-white/[0.08] transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
                <span className="truncate">{copy.shortcutQuiz}</span>
              </button>
              <button
                type="button"
                onClick={() => onLaunchPlay('games')}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-200 hover:bg-white/[0.08] transition-colors"
              >
                <Gamepad2 className="h-3.5 w-3.5 text-purple-400" aria-hidden="true" />
                <span className="truncate">{copy.shortcutMemory}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('play')}
              className="inline-flex min-h-[44px] w-full items-center justify-between rounded-xl bg-blue-600/20 px-4 text-sm font-semibold text-blue-200 hover:bg-blue-600/30 transition-colors"
            >
              <span>{copy.openPlay}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Zindagi Daily Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0D1426] p-6 transition-colors hover:border-purple-400/30">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-500/15 text-purple-300">
                <CalendarCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium text-slate-400 tabular-nums">
                {tasks.filter((item) => !item.completed).length} {language === 'hi' ? 'बाकी कार्य' : 'open tasks'}
              </span>
            </div>
            <h2 className="mt-4 text-xl font-semibold text-white">{copy.cardDailyTitle}</h2>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">{copy.cardDailyDesc}</p>
          </div>

          <div className="mt-6 space-y-2 border-t border-white/[0.07] pt-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onLaunchDaily('tasks')}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-200 hover:bg-white/[0.08] transition-colors"
              >
                <Plus className="h-3.5 w-3.5 text-purple-400" aria-hidden="true" />
                <span className="truncate">{copy.shortcutTask}</span>
              </button>
              <button
                type="button"
                onClick={() => onLaunchDaily('expenses')}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-200 hover:bg-white/[0.08] transition-colors"
              >
                <Wallet className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span className="truncate">{copy.shortcutExpense}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('daily')}
              className="inline-flex min-h-[44px] w-full items-center justify-between rounded-xl bg-purple-600/20 px-4 text-sm font-semibold text-purple-200 hover:bg-purple-600/30 transition-colors"
            >
              <span>{copy.openDaily}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Upcoming Reminders Strip */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-indigo-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-white">{copy.dueReminders}</h2>
          </div>
          <button
            type="button"
            onClick={() => onLaunchDaily('reminders')}
            className="text-xs font-medium text-indigo-300 hover:text-indigo-200 transition-colors whitespace-nowrap"
          >
            {language === 'hi' ? 'प्रबंधित करें →' : 'Manage →'}
          </button>
        </div>

        {activeReminders.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">{copy.noReminders}</p>
        ) : (
          <div className="mt-4 divide-y divide-white/[0.06]">
            {activeReminders.map((rem) => (
              <div key={rem.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-100">{rem.title}</p>
                  <p className="text-xs text-slate-400 tabular-nums">
                    {rem.dateTime.replace('T', ' · ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDismissReminder(rem.id)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs font-medium text-slate-300 hover:bg-white/[0.06] whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>{t(language).daily.reminders.dismiss}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
