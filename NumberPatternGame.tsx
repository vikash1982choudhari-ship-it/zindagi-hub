import React, { useEffect, useRef, useState } from 'react';
import { Award, CheckCircle2, Play, RotateCcw, XCircle } from 'lucide-react';
import { t } from '../../data/translations';
import type { Language, QuizDifficulty } from '../../types';

interface NumberPatternGameProps {
  language: Language;
  onStartSession?: () => void;
  onRecordLocal?: (score: number, accuracy: number) => void;
  onFinish: (score: number, accuracy: number) => Promise<{ ok: boolean; error?: string } | void>;
}

interface PatternQuestion {
  sequence: string[];
  answer: number;
  options: number[];
  hint: { en: string; hi: string };
}

function makeOptions(answer: number): number[] {
  const set = new Set<number>([answer]);
  const deltas = [-6, -4, -3, -2, -1, 1, 2, 3, 4, 6, 8, -8, 10, -10];
  while (set.size < 4) {
    const d = deltas[Math.floor(Math.random() * deltas.length)];
    const candidate = answer + d;
    if (candidate >= 0) set.add(candidate);
  }
  return [...set].sort((a, b) => a - b);
}

function generatePatternRound(difficulty: QuizDifficulty): PatternQuestion {
  const kind = Math.floor(Math.random() * 4);

  if (difficulty === 'easy') {
    const start = Math.floor(Math.random() * 12) + 2;
    const step = Math.floor(Math.random() * 7) + 2;
    const vals = [start, start + step, start + step * 2, start + step * 3];
    const ans = start + step * 4;
    return {
      sequence: [...vals.map(String), '?'],
      answer: ans,
      options: makeOptions(ans),
      hint: {
        en: `Constant addition of +${step} at every step.`,
        hi: `हर कदम पर +${step} जोड़ा जा रहा है।`,
      },
    };
  }

  if (difficulty === 'medium') {
    if (kind % 2 === 0) {
      // Growing step: +d, +2d, +3d, +4d
      const start = Math.floor(Math.random() * 6) + 2;
      const base = Math.floor(Math.random() * 3) + 2;
      const s1 = start;
      const s2 = s1 + base;
      const s3 = s2 + base * 2;
      const s4 = s3 + base * 3;
      const ans = s4 + base * 4;
      return {
        sequence: [s1, s2, s3, s4].map(String).concat('?'),
        answer: ans,
        options: makeOptions(ans),
        hint: {
          en: `Step size grows by +${base} each time (+${base}, +${base * 2}, +${base * 3}, +${base * 4}).`,
          hi: `अंतर हर बार +${base} बढ़ता है (+${base}, +${base * 2}, +${base * 3}, +${base * 4})।`,
        },
      };
    }
    // Geometric x2 + offset
    const start = Math.floor(Math.random() * 4) + 2;
    const mult = Math.random() > 0.5 ? 2 : 3;
    const vals = [start, start * mult, start * mult ** 2, start * mult ** 3];
    const ans = start * mult ** 4;
    return {
      sequence: [...vals.map(String), '?'],
      answer: ans,
      options: makeOptions(ans),
      hint: {
        en: `Each number is multiplied by ${mult}.`,
        hi: `प्रत्येक संख्या को ${mult} से गुणा किया जा रहा है।`,
      },
    };
  }

  // Hard: Squares + offset or Fibonacci-shifted
  if (kind % 2 === 0) {
    const nStart = Math.floor(Math.random() * 4) + 2;
    const offset = Math.floor(Math.random() * 5) + 1;
    const vals = [0, 1, 2, 3].map((i) => (nStart + i) ** 2 + offset);
    const ans = (nStart + 4) ** 2 + offset;
    return {
      sequence: [...vals.map(String), '?'],
      answer: ans,
      options: makeOptions(ans),
      hint: {
        en: `Pattern is n² + ${offset} starting from n = ${nStart}.`,
        hi: `पैटर्न n = ${nStart} से शुरू होकर n² + ${offset} है।`,
      },
    };
  }

  const a = Math.floor(Math.random() * 5) + 2;
  const b = Math.floor(Math.random() * 6) + 3;
  const c = a + b;
  const d = b + c;
  const ans = c + d;
  return {
    sequence: [a, b, c, d].map(String).concat('?'),
    answer: ans,
    options: makeOptions(ans),
    hint: {
      en: 'Each number equals the sum of the two previous numbers.',
      hi: 'प्रत्येक संख्या पिछली दो संख्याओं का योग है।',
    },
  };
}

export const NumberPatternGame: React.FC<NumberPatternGameProps> = ({
  language,
  onStartSession,
  onRecordLocal,
  onFinish,
}) => {
  const copy = t(language).play;
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
  const [phase, setPhase] = useState<'idle' | 'playing' | 'gameover'>('idle');
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [question, setQuestion] = useState<PatternQuestion>(() => generatePatternRound('medium'));
  const [selected, setSelected] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const recordedRef = useRef(false);

  const totalRounds = 8;
  const mult = difficulty === 'hard' ? 1.5 : difficulty === 'medium' ? 1.25 : 1;

  const startGame = () => {
    onStartSession?.();
    setPhase('playing');
    setRound(1);
    setScore(0);
    setCorrectCount(0);
    setSelected(null);
    setSaved(false);
    setSubmitting(false);
    setSubmitError('');
    recordedRef.current = false;
    setQuestion(generatePatternRound(difficulty));
  };

  const handleChoose = (opt: number) => {
    if (selected !== null) return;
    setSelected(opt);
    if (opt === question.answer) {
      setCorrectCount((c) => c + 1);
      setScore((s) => s + Math.round(30 * mult));
    }
  };

  const handleNext = () => {
    if (round >= totalRounds) {
      setPhase('gameover');
    } else {
      setRound((r) => r + 1);
      setSelected(null);
      setQuestion(generatePatternRound(difficulty));
    }
  };

  const accuracy = Math.round((correctCount / totalRounds) * 100);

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
          <h3 className="text-lg font-semibold text-white">{copy.games.patternTitle}</h3>
          <p className="text-xs text-slate-400">{copy.games.patternDesc}</p>
        </div>

        {phase !== 'idle' && (
          <div className="flex items-center gap-4 text-sm font-semibold tabular-nums">
            <span className="text-slate-300">
              {round}/{totalRounds}
            </span>
            <span className="text-indigo-300">{score} pts</span>
          </div>
        )}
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
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {copy.difficulties[diff]}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={startGame}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-indigo-600 px-6 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>{language === 'hi' ? 'पहेली शुरू करें' : 'Start Puzzle'}</span>
          </button>
        </div>
      )}

      {phase === 'playing' && (
        <div className="mx-auto mt-6 max-w-lg space-y-5">
          <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-white/10 bg-[#070B14] p-5">
            {question.sequence.map((item, idx) => (
              <div
                key={idx}
                className={`flex min-h-[48px] min-w-[52px] items-center justify-center rounded-xl border px-3 text-lg font-bold font-mono-num ${
                  item === '?'
                    ? 'border-indigo-400/60 bg-indigo-500/20 text-indigo-200'
                    : 'border-white/10 bg-[#131C33] text-white'
                }`}
              >
                {item}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {question.options.map((opt) => {
              const answered = selected !== null;
              const isCorrect = opt === question.answer;
              const isPicked = selected === opt;
              let cls =
                'border-white/10 bg-[#131C33] text-white hover:border-indigo-400/40 hover:bg-indigo-500/10';
              if (answered) {
                if (isCorrect) cls = 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100';
                else if (isPicked) cls = 'border-rose-400/60 bg-rose-500/20 text-rose-100';
                else cls = 'border-white/5 bg-[#0A1020] text-slate-500';
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={answered}
                  onClick={() => handleChoose(opt)}
                  className={`flex min-h-[52px] items-center justify-between rounded-xl border px-4 text-base font-bold font-mono-num transition-colors ${cls}`}
                >
                  <span>{opt}</span>
                  {answered && isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                  {answered && isPicked && !isCorrect && (
                    <XCircle className="h-4 w-4 text-rose-400" />
                  )}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-400/25 bg-indigo-500/10 p-4">
              <p className="text-xs sm:text-sm text-indigo-100">{question.hint[language]}</p>
              <button
                type="button"
                onClick={handleNext}
                className="min-h-[40px] rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-500 ml-auto"
              >
                {round >= totalRounds ? copy.finishQuiz : copy.nextQuestion}
              </button>
            </div>
          )}
        </div>
      )}

      {phase === 'gameover' && (
        <div className="py-6 text-center space-y-4">
          <p className="text-2xl font-bold text-white tabular-nums">
            {score} {language === 'hi' ? 'अंक' : 'Points'}
          </p>
          <p className="text-sm text-slate-300 tabular-nums">
            {correctCount}/{totalRounds} {language === 'hi' ? 'सही' : 'correct'} · {accuracy}% ·{' '}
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
            {saved && <span className="text-xs font-semibold text-emerald-300">{copy.scoreSaved}</span>}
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
