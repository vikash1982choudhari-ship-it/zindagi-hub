import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Delete, Play, RotateCcw } from 'lucide-react';
import { t } from '../../data/translations';
import type { Language, QuizDifficulty } from '../../types';

interface MathBlitzGameProps {
  language: Language;
  onStartSession?: () => void;
  onRecordLocal?: (score: number, accuracy: number) => void;
  onFinish: (score: number, accuracy: number) => Promise<{ ok: boolean; error?: string } | void>;
}

interface MathProblem {
  prompt: string;
  answer: number;
}

function generateProblem(level: number, diff: QuizDifficulty): MathProblem {
  const ops = diff === 'easy' ? ['+', '-'] : ['+', '-', '×'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  const maxBase =
    diff === 'hard'
      ? Math.min(85, 25 + level * 6)
      : diff === 'medium'
        ? Math.min(45, 14 + level * 4)
        : Math.min(24, 9 + level * 2);

  if (op === '+') {
    const a = Math.floor(Math.random() * maxBase) + 4;
    const b = Math.floor(Math.random() * maxBase) + 3;
    return { prompt: `${a} + ${b}`, answer: a + b };
  }
  if (op === '-') {
    const a = Math.floor(Math.random() * maxBase) + 12;
    const b = Math.floor(Math.random() * (a - 1)) + 1;
    return { prompt: `${a} − ${b}`, answer: a - b };
  }
  const maxFactor = diff === 'hard' ? 14 : 9;
  const a = Math.floor(Math.random() * (5 + Math.min(8, level))) + 3;
  const b = Math.floor(Math.random() * maxFactor) + 2;
  return { prompt: `${a} × ${b}`, answer: a * b };
}

export const MathBlitzGame: React.FC<MathBlitzGameProps> = ({
  language,
  onStartSession,
  onRecordLocal,
  onFinish,
}) => {
  const copy = t(language).play;
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
  const [phase, setPhase] = useState<'idle' | 'playing' | 'gameover'>('idle');
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [problem, setProblem] = useState<MathProblem>(() => generateProblem(1, 'medium'));
  const [typed, setTyped] = useState('');
  const [feedback, setFeedback] = useState<'none' | 'right' | 'wrong'>('none');
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const recordedRef = useRef(false);

  const mult = difficulty === 'hard' ? 1.5 : difficulty === 'medium' ? 1.25 : 1;

  const startGame = () => {
    onStartSession?.();
    setPhase('playing');
    setTimeLeft(60);
    setScore(0);
    setStreak(0);
    setCorrect(0);
    setAttempts(0);
    setTyped('');
    setFeedback('none');
    setSaved(false);
    setSubmitting(false);
    setSubmitError('');
    recordedRef.current = false;
    setProblem(generateProblem(1, difficulty));
  };

  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setPhase('gameover');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  const submitAnswer = useCallback(() => {
    if (phase !== 'playing' || !typed) return;
    const val = Number(typed);
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    if (val === problem.answer) {
      const nextStreak = streak + 1;
      const nextCorrect = correct + 1;
      setStreak(nextStreak);
      setCorrect(nextCorrect);
      setScore((s) => s + Math.round((20 + Math.min(30, nextStreak * 5)) * mult));
      setFeedback('right');
      setProblem(generateProblem(1 + Math.floor(nextCorrect / 3), difficulty));
    } else {
      setStreak(0);
      setFeedback('wrong');
      setProblem(generateProblem(1 + Math.floor(correct / 3), difficulty));
    }
    setTyped('');
    window.setTimeout(() => setFeedback('none'), 260);
  }, [attempts, correct, difficulty, mult, phase, problem.answer, streak, typed]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        setTyped((p) => (p.length < 4 ? p + e.key : p));
      } else if (e.key === 'Backspace') {
        setTyped((p) => p.slice(0, -1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        submitAnswer();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [phase, submitAnswer]);

  const accuracy = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;

  useEffect(() => {
    if (phase === 'gameover' && !recordedRef.current) {
      recordedRef.current = true;
      onRecordLocal?.(score, accuracy);
    }
  }, [accuracy, onRecordLocal, phase, score]);

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div>
          <h3 className="text-lg font-semibold text-white">{copy.games.mathTitle}</h3>
          <p className="text-xs text-slate-400">{copy.games.mathDesc}</p>
        </div>

        <div className="flex items-center gap-4 text-sm font-semibold tabular-nums">
          <span className={timeLeft <= 10 && phase === 'playing' ? 'text-rose-300' : 'text-slate-300'}>
            {timeLeft}s
          </span>
          <span className="text-indigo-300">{score} pts</span>
        </div>
      </div>

      {phase === 'idle' && (
        <div className="py-8 text-center space-y-5">
          <div>
            <p className="text-xs font-medium text-slate-400 mb-2.5">{copy.difficultyLabel}</p>
            <div className="inline-flex rounded-xl border border-white/10 bg-[#070B14] p-1 gap-1">
              {(['easy', 'medium', 'hard'] as QuizDifficulty[]).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setDifficulty(diff)}
                  className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold transition-colors ${
                    difficulty === diff
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {copy.difficulties[diff]}
                </button>
              ))}
            </div>
          </div>

          <p className="text-sm text-slate-300 max-w-sm mx-auto">
            {language === 'hi'
              ? 'ऑन-स्क्रीन कीपैड या कीबोर्ड से 60 सेकंड में अधिकतम सही उत्तर दें।'
              : 'Use the touch keypad or your keyboard to solve as many as you can in 60 seconds.'}
          </p>
          <button
            type="button"
            onClick={startGame}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>{language === 'hi' ? 'दौड़ शुरू करें' : 'Start 60s Sprint'}</span>
          </button>
        </div>
      )}

      {phase === 'playing' && (
        <div className="mx-auto mt-6 max-w-xs space-y-4">
          <div
            className={`rounded-2xl border p-5 text-center transition-colors ${
              feedback === 'right'
                ? 'border-emerald-400/50 bg-emerald-500/15'
                : feedback === 'wrong'
                  ? 'border-rose-400/50 bg-rose-500/15'
                  : 'border-white/10 bg-[#070B14]'
            }`}
          >
            <p className="text-xs text-slate-400 tabular-nums">
              {copy.streak}: {streak} · {copy.difficulties[difficulty]}
            </p>
            <p className="mt-2 text-3xl font-bold text-white font-mono-num">{problem.prompt}</p>
            <div className="mt-3 min-h-[40px] rounded-xl border border-white/10 bg-[#131C33] px-4 py-2 text-xl font-bold text-indigo-200 font-mono-num">
              {typed || '?'}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => setTyped((p) => (p.length < 4 ? p + digit : p))}
                className="min-h-[48px] rounded-xl border border-white/10 bg-[#131C33] text-lg font-semibold text-white hover:bg-white/10 active:scale-95 transition"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setTyped((p) => p.slice(0, -1))}
              aria-label="Backspace"
              className="flex min-h-[48px] items-center justify-center rounded-xl border border-white/10 bg-[#131C33] text-slate-300 hover:bg-white/10 active:scale-95 transition"
            >
              <Delete className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setTyped((p) => (p.length < 4 ? p + '0' : p))}
              className="min-h-[48px] rounded-xl border border-white/10 bg-[#131C33] text-lg font-semibold text-white hover:bg-white/10 active:scale-95 transition"
            >
              0
            </button>
            <button
              type="button"
              onClick={submitAnswer}
              className="min-h-[48px] rounded-xl bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-500 active:scale-95 transition"
            >
              {language === 'hi' ? 'जांचें' : 'Go'}
            </button>
          </div>
        </div>
      )}

      {phase === 'gameover' && (
        <div className="py-6 text-center space-y-4">
          <p className="text-2xl font-bold text-white tabular-nums">
            {score} {language === 'hi' ? 'अंक' : 'Points'}
          </p>
          <p className="text-sm text-slate-300 tabular-nums">
            {correct}/{attempts} {language === 'hi' ? 'सही' : 'correct'} · {accuracy}% ·{' '}
            {copy.difficulties[difficulty]}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {!saved && score > 0 && (
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  setSubmitError('');
                  const res = await onFinish(score, accuracy);
                  setSubmitting(false);
                  if (res && !res.ok) {
                    setSubmitError(res.error || 'Could not save score.');
                  } else {
                    setSaved(true);
                  }
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                <Award className="h-4 w-4" aria-hidden="true" />
                <span>{copy.submitScore}</span>
              </button>
            )}
            {saved && (
              <span className="text-xs font-semibold text-emerald-300">{copy.scoreSaved}</span>
            )}
            <button
              type="button"
              onClick={() => setPhase('idle')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 text-sm font-semibold text-white hover:bg-white/[0.09]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{copy.playAgain}</span>
            </button>
          </div>
          {submitError && (
            <p className="text-xs text-amber-300" role="status">
              {submitError}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
