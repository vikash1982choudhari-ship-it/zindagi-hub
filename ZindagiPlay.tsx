import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Brain,
  Calculator,
  Calendar,
  CheckCircle2,
  Gamepad2,
  Grid3X3,
  Hash,
  HelpCircle,
  Loader2,
  Play,
  RotateCcw,
  Trophy,
  Type as TypeIcon,
  XCircle,
} from 'lucide-react';
import { QUIZ_QUESTIONS } from '../data/quizQuestions';
import { t } from '../data/translations';
import type {
  GameType,
  Language,
  LeaderboardEntry,
  PlayerStats,
  PlaySubTab,
  QuizCategory,
  QuizDifficulty,
  QuizQuestion,
} from '../types';
import { formatReadableDate, getDailySeed, getTodayStr } from '../utils/format';
import { apiRequest } from '../utils/api';
import { isQuotaExceededError } from '../lib/firebase';
import { fetchFirestoreLeaderboard, submitFirestoreLeaderboardScore } from '../lib/firestoreWorkspace';
import { MemoryMatrixGame } from './games/MemoryMatrixGame';
import { MathBlitzGame } from './games/MathBlitzGame';
import { NumberPatternGame } from './games/NumberPatternGame';
import { WordSparkGame } from './games/WordSparkGame';

interface ZindagiPlayProps {
  language: Language;
  initialSubTab?: PlaySubTab;
  playerStats: PlayerStats;
  onRecordGame: (game: GameType, score: number, accuracy: number, isDaily?: boolean) => void;
  isCloudVerifiedUser?: boolean;
  authUid?: string | null;
}

function shuffleQuestions(list: QuizQuestion[], count: number): QuizQuestion[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, Math.min(count, arr.length));
}

function getDailyQuestions(dateStr: string): QuizQuestion[] {
  const seed = getDailySeed(dateStr);
  const arr = [...QUIZ_QUESTIONS];
  let s = seed;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, 5);
}

export const ZindagiPlay: React.FC<ZindagiPlayProps> = ({
  language,
  initialSubTab = 'quiz',
  playerStats,
  onRecordGame,
  isCloudVerifiedUser = false,
  authUid = null,
}) => {
  const copy = t(language).play;
  const today = getTodayStr();

  const [subTab, setSubTab] = useState<PlaySubTab>(initialSubTab);
  const [selectedCategory, setSelectedCategory] = useState<'all' | QuizCategory>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<'all' | QuizDifficulty>('all');
  const [questionCount, setQuestionCount] = useState<10 | 20 | 60>(10);

  const [quizSession, setQuizSession] = useState<{
    mode: 'quiz' | 'daily';
    questions: QuizQuestion[];
    index: number;
    selectedOption: number | null;
    correctCount: number;
    score: number;
    streak: number;
    finished: boolean;
    saved: boolean;
    submitting?: boolean;
    submitError?: string;
  } | null>(null);

  const [activeGame, setActiveGame] = useState<'memory' | 'math' | 'word' | 'pattern'>('memory');
  const sessionsRef = useRef<Partial<Record<GameType, string | null>>>({});
  const guestLbBlockedMsgRef = useRef<string>('');

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [lbFilter, setLbFilter] = useState<'all' | GameType>('all');
  const [lbLoading, setLbLoading] = useState(false);
  const [lbError, setLbError] = useState('');

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const fetchLeaderboard = useCallback(
    async (filter: 'all' | GameType) => {
      setLbLoading(true);
      setLbError('');
      try {
        if (isCloudVerifiedUser && authUid) {
          const entries = await fetchFirestoreLeaderboard(filter);
          setLeaderboard(entries);
          return;
        }
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 10000);
        try {
          const res = await fetch(`/api/leaderboard?game=${filter}`, {
            signal: controller.signal,
          });
          if (!res.ok) throw new Error('Failed to load leaderboard');
          const data = (await res.json()) as {
            entries?: LeaderboardEntry[];
            cloudSignInRequired?: boolean;
            message?: string;
            messageHi?: string;
          };
          setLeaderboard(data.entries || []);
          if (data.cloudSignInRequired && (!data.entries || data.entries.length === 0)) {
            setLbError(
              (language === 'hi' ? data.messageHi || data.message : data.message) || ''
            );
          }
        } finally {
          window.clearTimeout(timer);
        }
      } catch (err) {
        if (isQuotaExceededError(err)) {
          setLbError(
            language === 'hi'
              ? 'Firebase Spark की दैनिक सीमा पूरी हो गई है। आपका स्थानीय स्कोर सुरक्षित है।'
              : 'Firebase Spark daily read limit reached. Quota resets daily; your local scores remain saved.'
          );
        } else {
          setLbError(
            language === 'hi'
              ? 'लीडरबोर्ड लोड नहीं हो सका। ऑफ़लाइन मोड में आपके स्थानीय स्कोर सुरक्षित हैं।'
              : 'Could not reach leaderboard right now. Your local personal bests remain saved.'
          );
        }
      } finally {
        setLbLoading(false);
      }
    },
    [authUid, isCloudVerifiedUser, language]
  );

  useEffect(() => {
    if (subTab === 'leaderboard') {
      fetchLeaderboard(lbFilter);
    }
  }, [subTab, lbFilter, fetchLeaderboard]);

  const startLeaderboardSession = useCallback(
    async (game: GameType) => {
      sessionsRef.current[game] = null;
      guestLbBlockedMsgRef.current = '';
      if (isCloudVerifiedUser && authUid) return;
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 8000);
        try {
          const res = await fetch('/api/leaderboard/session', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'ZindagiHub',
            },
            signal: controller.signal,
            body: JSON.stringify({ game }),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              sessionToken?: string | null;
              cloudSignInRequired?: boolean;
              message?: string;
              messageHi?: string;
            };
            if (data.sessionToken) {
              sessionsRef.current[game] = data.sessionToken;
            } else if (data.cloudSignInRequired) {
              guestLbBlockedMsgRef.current =
                (language === 'hi' ? data.messageHi || data.message : data.message) || '';
            }
          }
        } finally {
          window.clearTimeout(timer);
        }
      } catch {
        // Offline play still tracks local personal stats
      }
    },
    [authUid, isCloudVerifiedUser, language]
  );

  const submitScoreToServer = useCallback(
    async (
      game: GameType,
      score: number,
      accuracy: number
    ): Promise<{ ok: boolean; error?: string }> => {
      if (isCloudVerifiedUser && authUid) {
        const safePlayerName = (playerStats.playerName || 'Aarav').trim().slice(0, 24) || 'Aarav';
        try {
          const allEntries = await submitFirestoreLeaderboardScore(authUid, {
            playerName: safePlayerName,
            game,
            score,
            accuracy,
            language,
          });
          setLeaderboard(lbFilter === 'all' ? allEntries : allEntries.filter((e) => e.game === lbFilter));
          return { ok: true };
        } catch (err) {
          if (isQuotaExceededError(err)) {
            return {
              ok: false,
              error:
                language === 'hi'
                  ? 'Firebase Spark की दैनिक सीमा पूरी हो गई है। आपका स्थानीय स्कोर सहेजा गया है।'
                  : 'Firebase Spark daily limit reached. Your local score remains saved.',
            };
          }
          return {
            ok: false,
            error:
              language === 'hi'
                ? 'Firestore लीडरबोर्ड पर स्कोर सहेजा नहीं जा सका।'
                : 'Could not save score to Cloud Firestore leaderboard.',
          };
        }
      }

      const sessionToken = sessionsRef.current[game];
      if (!sessionToken) {
        return {
          ok: false,
          error:
            guestLbBlockedMsgRef.current ||
            (language === 'hi'
              ? 'ऑफ़लाइन या बिना सर्वर सत्र के शुरू किए गए राउंड का स्कोर पब्लिक लीडरबोर्ड पर नहीं भेजा जा सकता (आपका स्थानीय स्कोर सहेजा गया है)।'
              : 'Sign in with Google or connect online to publish leaderboard scores. Your local personal best score is saved.'),
        };
      }

      const res = await apiRequest<{ entries?: LeaderboardEntry[] }>('/api/leaderboard', {
        method: 'POST',
        body: {
          playerName: playerStats.playerName || 'Player',
          game,
          score,
          accuracy,
          language,
          sessionToken,
        },
      });
      if (res.ok) {
        sessionsRef.current[game] = null;
        if (res.data?.entries) setLeaderboard(res.data.entries);
        return { ok: true };
      }
      return {
        ok: false,
        error:
          (language === 'hi' ? res.errorHi || res.error : res.error) ||
          (language === 'hi'
            ? 'लीडरबोर्ड पर स्कोर सहेजा नहीं जा सका।'
            : 'Could not save score to leaderboard.'),
      };
    },
    [authUid, isCloudVerifiedUser, language, lbFilter, playerStats.playerName]
  );

  const filteredPool = useMemo(() => {
    return QUIZ_QUESTIONS.filter((q) => {
      if (selectedCategory !== 'all' && q.category !== selectedCategory) return false;
      if (selectedDifficulty !== 'all' && q.difficulty !== selectedDifficulty) return false;
      return true;
    });
  }, [selectedCategory, selectedDifficulty]);

  const dailyQuestions = useMemo(() => getDailyQuestions(today), [today]);
  const isDailyDone = playerStats.lastDailyDate === today;

  const startQuiz = (mode: 'quiz' | 'daily') => {
    const pool =
      mode === 'daily'
        ? dailyQuestions
        : shuffleQuestions(filteredPool, Math.min(questionCount, filteredPool.length));

    if (pool.length === 0) return;

    void startLeaderboardSession(mode);
    setQuizSession({
      mode,
      questions: pool,
      index: 0,
      selectedOption: null,
      correctCount: 0,
      score: 0,
      streak: 0,
      finished: false,
      saved: false,
      submitting: false,
      submitError: undefined,
    });
  };

  const handleSelectOption = (optIdx: number) => {
    if (!quizSession || quizSession.selectedOption !== null) return;
    const currentQ = quizSession.questions[quizSession.index];
    const isCorrect = optIdx === currentQ.correctIndex;
    const nextStreak = isCorrect ? quizSession.streak + 1 : 0;
    const diffBonus = currentQ.difficulty === 'hard' ? 15 : currentQ.difficulty === 'medium' ? 5 : 0;
    const gained = isCorrect ? 25 + diffBonus + nextStreak * 5 : 0;

    setQuizSession({
      ...quizSession,
      selectedOption: optIdx,
      correctCount: quizSession.correctCount + (isCorrect ? 1 : 0),
      score: quizSession.score + gained,
      streak: nextStreak,
    });
  };

  const handleNextQuestion = () => {
    if (!quizSession) return;
    const isLast = quizSession.index + 1 >= quizSession.questions.length;
    if (isLast) {
      const accuracy = Math.round((quizSession.correctCount / quizSession.questions.length) * 100);
      onRecordGame(quizSession.mode, quizSession.score, accuracy, quizSession.mode === 'daily');
      setQuizSession({ ...quizSession, finished: true });
    } else {
      setQuizSession({
        ...quizSession,
        index: quizSession.index + 1,
        selectedOption: null,
      });
    }
  };

  const subTabs: Array<{ id: PlaySubTab; label: string; icon: React.ReactNode }> = [
    { id: 'quiz', label: copy.tabs.quiz, icon: <HelpCircle className="h-4 w-4" /> },
    { id: 'daily', label: copy.tabs.daily, icon: <Calendar className="h-4 w-4" /> },
    { id: 'games', label: copy.tabs.games, icon: <Brain className="h-4 w-4" /> },
    { id: 'leaderboard', label: copy.tabs.leaderboard, icon: <Trophy className="h-4 w-4" /> },
  ];

  const categories: Array<'all' | QuizCategory> = ['all', 'gk', 'science', 'history', 'logic', 'arts'];
  const difficulties: Array<'all' | QuizDifficulty> = ['all', 'easy', 'medium', 'hard'];

  const renderQuizPlayer = () => {
    if (!quizSession) return null;

    if (quizSession.finished) {
      const total = quizSession.questions.length;
      const accuracy = Math.round((quizSession.correctCount / total) * 100);
      return (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-6 sm:p-8 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-300">
            <Award className="h-7 w-7" />
          </div>
          <div>
            <p className="text-xs font-medium text-indigo-300">
              {quizSession.mode === 'daily' ? copy.dailyCompleted : copy.tabs.quiz}
            </p>
            <h2 className="mt-1 text-3xl font-bold text-white tabular-nums">
              {quizSession.score} {copy.score}
            </h2>
            <p className="mt-2 text-sm text-slate-300 tabular-nums">
              {quizSession.correctCount}/{total} {language === 'hi' ? 'सही उत्तर' : 'correct'} ·{' '}
              {copy.accuracy} {accuracy}%
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {!quizSession.saved && quizSession.score > 0 && (
              <button
                type="button"
                disabled={quizSession.submitting}
                onClick={async () => {
                  setQuizSession((prev) =>
                    prev ? { ...prev, submitting: true, submitError: undefined } : null
                  );
                  const res = await submitScoreToServer(
                    quizSession.mode,
                    quizSession.score,
                    accuracy
                  );
                  setQuizSession((prev) =>
                    prev
                      ? {
                          ...prev,
                          submitting: false,
                          saved: res.ok,
                          submitError: res.ok ? undefined : res.error,
                        }
                      : null
                  );
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50 transition-colors"
              >
                <Trophy className="h-4 w-4" aria-hidden="true" />
                <span>{copy.submitScore}</span>
              </button>
            )}
            {quizSession.saved && (
              <span className="text-xs font-semibold text-emerald-300">{copy.scoreSaved}</span>
            )}

            <button
              type="button"
              onClick={() => setQuizSession(null)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 text-sm font-semibold text-white hover:bg-white/[0.09] transition-colors"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{copy.playAgain}</span>
            </button>
          </div>
          {quizSession.submitError && (
            <p className="text-xs text-amber-300" role="status">
              {quizSession.submitError}
            </p>
          )}
        </div>
      );
    }

    const q = quizSession.questions[quizSession.index];
    const hasAnswered = quizSession.selectedOption !== null;
    const progressPct = Math.round(((quizSession.index + 1) / quizSession.questions.length) * 100);

    return (
      <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 sm:p-7 space-y-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 tabular-nums">
            <span>
              {copy.categories[q.category]} · {copy.difficulties[q.difficulty]} ·{' '}
              {quizSession.index + 1}/{quizSession.questions.length}
            </span>
            <span className="font-semibold text-indigo-300">
              {copy.score}: {quizSession.score} · {copy.streak}: {quizSession.streak}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <h2 className="text-lg sm:text-xl font-semibold text-white leading-snug">
          {q.question[language]}
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {q.options[language].map((optionText, idx) => {
            const isSelected = quizSession.selectedOption === idx;
            const isCorrect = idx === q.correctIndex;

            let btnStyle =
              'border-white/10 bg-[#131C33] text-slate-100 hover:border-indigo-400/40 hover:bg-indigo-500/10';
            if (hasAnswered) {
              if (isCorrect) {
                btnStyle = 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100';
              } else if (isSelected) {
                btnStyle = 'border-rose-400/60 bg-rose-500/20 text-rose-100';
              } else {
                btnStyle = 'border-white/5 bg-[#0A1020] text-slate-500';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={hasAnswered}
                onClick={() => handleSelectOption(idx)}
                className={`flex min-h-[54px] items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${btnStyle}`}
              >
                <span>{optionText}</span>
                {hasAnswered && isCorrect && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                )}
                {hasAnswered && isSelected && !isCorrect && (
                  <XCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        {hasAnswered && (
          <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/10 p-4 space-y-3">
            <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed">
              {q.explanation[language]}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleNextQuestion}
                className="min-h-[42px] rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
              >
                {quizSession.index + 1 >= quizSession.questions.length
                  ? copy.finishQuiz
                  : copy.nextQuestion}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const readyCount = Math.min(questionCount, filteredPool.length);

  return (
    <div className="space-y-6">
      {/* Header & Player Stats Strip */}
      <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">{copy.title}</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs tabular-nums">
          <div>
            <p className="text-slate-400">{copy.xp}</p>
            <p className="text-lg font-bold text-indigo-300">{playerStats.totalXp}</p>
          </div>
          <div>
            <p className="text-slate-400">{language === 'hi' ? 'डेली स्ट्रीक' : 'Daily Streak'}</p>
            <p className="text-lg font-bold text-blue-300">{playerStats.dailyStreak}</p>
          </div>
          <div>
            <p className="text-slate-400">{language === 'hi' ? 'खेले गए गेम' : 'Games'}</p>
            <p className="text-lg font-bold text-white">{playerStats.gamesPlayed}</p>
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {subTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setSubTab(tab.id);
              setQuizSession(null);
            }}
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

      {/* QUIZ ARENA */}
      {subTab === 'quiz' && (
        <>
          {quizSession ? (
            renderQuizPlayer()
          ) : (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-6 space-y-6">
              <div>
                <p className="text-xs font-medium text-slate-400 mb-3">
                  {language === 'hi'
                    ? 'विषय चुनें (कुल 60 प्रश्न)'
                    : 'Select Topic (60 Questions Bank)'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-[40px] rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        selectedCategory === cat
                          ? 'bg-blue-600 text-white'
                          : 'border border-white/10 bg-[#131C33] text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {copy.categories[cat]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-slate-400 mb-2.5">{copy.difficultyLabel}</p>
                  <div className="flex flex-wrap gap-2">
                    {difficulties.map((diff) => (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => setSelectedDifficulty(diff)}
                        className={`min-h-[40px] rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          selectedDifficulty === diff
                            ? 'bg-indigo-600 text-white'
                            : 'border border-white/10 bg-[#131C33] text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {copy.difficulties[diff]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-400 mb-2.5">{copy.questionCount}</p>
                  <div className="flex gap-2">
                    {([10, 20, 60] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setQuestionCount(cnt)}
                        className={`min-h-[40px] rounded-xl px-4 text-xs font-semibold tabular-nums transition-colors ${
                          questionCount === cnt
                            ? 'bg-indigo-600 text-white'
                            : 'border border-white/10 bg-[#131C33] text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5">
                <p className="text-xs text-slate-400 tabular-nums">
                  {language === 'hi'
                    ? `${readyCount} प्रश्न तैयार हैं (${filteredPool.length} उपलब्ध)`
                    : `${readyCount} questions ready (${filteredPool.length} matching filter)`}
                </p>
                <button
                  type="button"
                  disabled={readyCount === 0}
                  onClick={() => startQuiz('quiz')}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-indigo-600 px-6 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-45 transition-colors"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>{copy.startQuiz}</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* DAILY CHALLENGE */}
      {subTab === 'daily' && (
        <>
          {quizSession ? (
            renderQuizPlayer()
          ) : (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-indigo-300 tabular-nums">{today}</p>
                  <h2 className="mt-1 text-2xl font-bold text-white">{copy.dailyTitle}</h2>
                  <p className="mt-2 max-w-xl text-sm text-slate-300 leading-relaxed">
                    {copy.dailyDesc}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#131C33] px-5 py-3 text-center">
                  <p className="text-xs text-slate-400">
                    {language === 'hi' ? 'वर्तमान स्ट्रीक' : 'Current Streak'}
                  </p>
                  <p className="text-2xl font-bold text-blue-300 tabular-nums">
                    {playerStats.dailyStreak}
                  </p>
                </div>
              </div>

              <div className="pt-2">
                {isDailyDone ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-200">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>{copy.dailyCompleted}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => startQuiz('daily')}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 px-4 text-xs font-semibold text-slate-200 hover:bg-white/[0.06]"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {language === 'hi' ? 'अभ्यास के लिए फिर खेलें' : 'Replay for Practice'}
                      </span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => startQuiz('daily')}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>{copy.dailyStart}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* BRAIN GAMES (4 PLAYABLE GAMES) */}
      {subTab === 'games' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setActiveGame('memory')}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${
                activeGame === 'memory'
                  ? 'border-indigo-400/50 bg-indigo-500/15'
                  : 'border-white/[0.08] bg-[#0D1426] hover:bg-white/[0.04]'
              }`}
            >
              <Grid3X3 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-300" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-white">{copy.games.memoryTitle}</p>
                <p className="mt-1 text-xs text-slate-400">{copy.games.memoryDesc}</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveGame('math')}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${
                activeGame === 'math'
                  ? 'border-blue-400/50 bg-blue-500/15'
                  : 'border-white/[0.08] bg-[#0D1426] hover:bg-white/[0.04]'
              }`}
            >
              <Calculator className="mt-0.5 h-5 w-5 shrink-0 text-blue-300" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-white">{copy.games.mathTitle}</p>
                <p className="mt-1 text-xs text-slate-400">{copy.games.mathDesc}</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveGame('word')}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${
                activeGame === 'word'
                  ? 'border-purple-400/50 bg-purple-500/15'
                  : 'border-white/[0.08] bg-[#0D1426] hover:bg-white/[0.04]'
              }`}
            >
              <TypeIcon className="mt-0.5 h-5 w-5 shrink-0 text-purple-300" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-white">{copy.games.wordTitle}</p>
                <p className="mt-1 text-xs text-slate-400">{copy.games.wordDesc}</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveGame('pattern')}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${
                activeGame === 'pattern'
                  ? 'border-indigo-400/50 bg-indigo-500/15'
                  : 'border-white/[0.08] bg-[#0D1426] hover:bg-white/[0.04]'
              }`}
            >
              <Hash className="mt-0.5 h-5 w-5 shrink-0 text-indigo-300" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-white">{copy.games.patternTitle}</p>
                <p className="mt-1 text-xs text-slate-400">{copy.games.patternDesc}</p>
              </div>
            </button>
          </div>

          {activeGame === 'memory' && (
            <MemoryMatrixGame
              language={language}
              onStartSession={() => void startLeaderboardSession('memory')}
              onRecordLocal={(score, accuracy) => onRecordGame('memory', score, accuracy)}
              onFinish={(score, accuracy) => submitScoreToServer('memory', score, accuracy)}
            />
          )}
          {activeGame === 'math' && (
            <MathBlitzGame
              language={language}
              onStartSession={() => void startLeaderboardSession('math')}
              onRecordLocal={(score, accuracy) => onRecordGame('math', score, accuracy)}
              onFinish={(score, accuracy) => submitScoreToServer('math', score, accuracy)}
            />
          )}
          {activeGame === 'word' && (
            <WordSparkGame
              language={language}
              onStartSession={() => void startLeaderboardSession('word')}
              onRecordLocal={(score, accuracy) => onRecordGame('word', score, accuracy)}
              onFinish={(score, accuracy) => submitScoreToServer('word', score, accuracy)}
            />
          )}
          {activeGame === 'pattern' && (
            <NumberPatternGame
              language={language}
              onStartSession={() => void startLeaderboardSession('pattern')}
              onRecordLocal={(score, accuracy) => onRecordGame('pattern', score, accuracy)}
              onFinish={(score, accuracy) => submitScoreToServer('pattern', score, accuracy)}
            />
          )}
        </div>
      )}

      {/* LEADERBOARD & SCORE TRACKING */}
      {subTab === 'leaderboard' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_340px]">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-indigo-300" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-white">{copy.tabs.leaderboard}</h2>
              </div>
              <select
                aria-label={copy.filterGame}
                value={lbFilter}
                onChange={(e) => setLbFilter(e.target.value as 'all' | GameType)}
                className="min-h-[38px] rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs font-medium text-white focus:border-indigo-400 focus:outline-none"
              >
                <option value="all">{t(language).common.all}</option>
                <option value="quiz">{copy.tabs.quiz}</option>
                <option value="daily">{copy.tabs.daily}</option>
                <option value="memory">{copy.games.memoryTitle}</option>
                <option value="math">{copy.games.mathTitle}</option>
                <option value="word">{copy.games.wordTitle}</option>
                <option value="pattern">{copy.games.patternTitle}</option>
              </select>
            </div>

            {lbLoading ? (
              <div className="flex items-center justify-center py-12 text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin mr-2" />
                <span className="text-sm">{language === 'hi' ? 'लोड हो रहा है...' : 'Loading...'}</span>
              </div>
            ) : lbError ? (
              <p className="py-8 text-sm text-amber-300">{lbError}</p>
            ) : leaderboard.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-400">{copy.leaderboardEmpty}</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                      <th className="py-2.5 pr-3 font-medium">#</th>
                      <th className="py-2.5 pr-3 font-medium">{t(language).common.playerName}</th>
                      <th className="py-2.5 pr-3 font-medium">{copy.filterGame}</th>
                      <th className="py-2.5 pr-3 text-right font-medium">{copy.accuracy}</th>
                      <th className="py-2.5 text-right font-medium">{copy.score}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] tabular-nums">
                    {leaderboard.map((entry, idx) => (
                      <tr key={entry.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 pr-3 font-mono-num text-slate-400">{idx + 1}</td>
                        <td className="py-3 pr-3 font-medium text-white">{entry.playerName}</td>
                        <td className="py-3 pr-3 text-xs text-slate-300 uppercase">{entry.game}</td>
                        <td className="py-3 pr-3 text-right text-slate-300">{entry.accuracy}%</td>
                        <td className="py-3 text-right font-bold text-indigo-300">{entry.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <aside className="space-y-5">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Gamepad2 className="h-4 w-4 text-blue-300" aria-hidden="true" />
                <h3 className="text-base font-semibold text-white">
                  {language === 'hi' ? 'व्यक्तिगत सर्वश्रेष्ठ' : 'Personal Bests'}
                </h3>
              </div>
              <div className="divide-y divide-white/[0.06] text-sm tabular-nums">
                {(['quiz', 'daily', 'memory', 'math', 'word', 'pattern'] as GameType[]).map((g) => (
                  <div key={g} className="flex items-center justify-between py-2.5">
                    <span className="capitalize text-slate-300">{g}</span>
                    <span className="font-semibold text-white">{playerStats.bestScores[g] || 0}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 space-y-3">
              <h3 className="text-base font-semibold text-white">{copy.recentGames}</h3>
              {playerStats.recentHistory.length === 0 ? (
                <p className="text-xs text-slate-400">
                  {language === 'hi'
                    ? 'अभी कोई मैच इतिहास नहीं है।'
                    : 'Play a round to see your score history here.'}
                </p>
              ) : (
                <div className="divide-y divide-white/[0.06] text-xs tabular-nums">
                  {playerStats.recentHistory.slice(0, 8).map((item) => (
                    <div key={item.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <span className="font-semibold uppercase text-slate-200">{item.game}</span>
                        <span className="mx-1.5 text-slate-500">·</span>
                        <span className="text-slate-400">
                          {formatReadableDate(item.date.slice(0, 10), language)}
                        </span>
                      </div>
                      <span className="font-semibold text-indigo-300">
                        {item.score} pts ({item.accuracy}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
