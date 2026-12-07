import React, { useEffect, useRef, useState } from 'react';
import { Award, Play, RotateCcw } from 'lucide-react';
import { t } from '../../data/translations';
import type { Language, QuizDifficulty } from '../../types';

interface MemoryMatrixGameProps {
  language: Language;
  onStartSession?: () => void;
  onRecordLocal?: (score: number, accuracy: number) => void;
  onFinish: (score: number, accuracy: number) => Promise<{ ok: boolean; error?: string } | void>;
}

export const MemoryMatrixGame: React.FC<MemoryMatrixGameProps> = ({
  language,
  onStartSession,
  onRecordLocal,
  onFinish,
}) => {
  const copy = t(language).play;
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
  const [phase, setPhase] = useState<'idle' | 'showing' | 'input' | 'gameover'>('idle');
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [sequence, setSequence] = useState<number[]>([]);
  const [activeTile, setActiveTile] = useState<number | null>(null);
  const [userStep, setUserStep] = useState(0);
  const [correctTaps, setCorrectTaps] = useState(0);
  const [totalTaps, setTotalTaps] = useState(0);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const timeoutsRef = useRef<number[]>([]);
  const recordedRef = useRef(false);

  const gridSize =
    difficulty === 'hard'
      ? level >= 3
        ? 5
        : 4
      : difficulty === 'medium'
        ? level >= 4
          ? 5
          : 4
        : level >= 5
          ? 4
          : 3;
  const totalCells = gridSize * gridSize;
  const stepInterval = difficulty === 'hard' ? 420 : difficulty === 'medium' ? 540 : 680;
  const litDuration = difficulty === 'hard' ? 270 : difficulty === 'medium' ? 350 : 460;
  const scoreMult = difficulty === 'hard' ? 1.5 : difficulty === 'medium' ? 1.25 : 1;

  const clearTimers = () => {
    timeoutsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutsRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const startRound = (nextLevel: number, diff: QuizDifficulty) => {
    clearTimers();
    const size =
      diff === 'hard'
        ? nextLevel >= 3
          ? 5
          : 4
        : diff === 'medium'
          ? nextLevel >= 4
            ? 5
            : 4
          : nextLevel >= 5
            ? 4
            : 3;
    const cells = size * size;
    const baseCount = diff === 'hard' ? 3 : 2;
    const count = Math.min(cells - 1, baseCount + nextLevel);
    const chosen: number[] = [];
    while (chosen.length < count) {
      const idx = Math.floor(Math.random() * cells);
      if (!chosen.includes(idx)) chosen.push(idx);
    }

    const interval = diff === 'hard' ? 420 : diff === 'medium' ? 540 : 680;
    const lit = diff === 'hard' ? 270 : diff === 'medium' ? 350 : 460;

    setSequence(chosen);
    setUserStep(0);
    setActiveTile(null);
    setPhase('showing');

    chosen.forEach((cellIdx, i) => {
      const t1 = window.setTimeout(() => {
        setActiveTile(cellIdx);
      }, 400 + i * interval);
      const t2 = window.setTimeout(() => {
        setActiveTile(null);
      }, 400 + i * interval + lit);
      timeoutsRef.current.push(t1, t2);
    });

    const tEnd = window.setTimeout(() => {
      setActiveTile(null);
      setPhase('input');
    }, 400 + chosen.length * interval + 120);
    timeoutsRef.current.push(tEnd);
  };

  const handleStartGame = () => {
    onStartSession?.();
    setLevel(1);
    setScore(0);
    setCorrectTaps(0);
    setTotalTaps(0);
    setSaved(false);
    setSubmitting(false);
    setSubmitError('');
    recordedRef.current = false;
    startRound(1, difficulty);
  };

  const handleTileTap = (idx: number) => {
    if (phase !== 'input') return;
    setTotalTaps((p) => p + 1);

    if (sequence[userStep] === idx) {
      const nextCorrect = correctTaps + 1;
      setCorrectTaps(nextCorrect);
      setActiveTile(idx);
      const t = window.setTimeout(() => setActiveTile(null), Math.min(180, litDuration));
      timeoutsRef.current.push(t);

      const nextStep = userStep + 1;
      if (nextStep === sequence.length) {
        const gained = Math.round((level * 40 + sequence.length * 15) * scoreMult);
        const nextScore = score + gained;
        setScore(nextScore);
        const nextLevel = level + 1;
        setLevel(nextLevel);
        setPhase('showing');
        const tNext = window.setTimeout(() => startRound(nextLevel, difficulty), Math.max(450, stepInterval));
        timeoutsRef.current.push(tNext);
      } else {
        setUserStep(nextStep);
      }
    } else {
      setPhase('gameover');
    }
  };

  const accuracy = totalTaps > 0 ? Math.round((correctTaps / totalTaps) * 100) : 0;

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
          <h3 className="text-lg font-semibold text-white">{copy.games.memoryTitle}</h3>
          <p className="text-xs text-slate-400">{copy.games.memoryDesc}</p>
        </div>
        <div className="flex items-center gap-4 text-sm font-semibold tabular-nums">
          <span className="text-slate-300">
            {language === 'hi' ? 'स्तर' : 'Level'} {level}
          </span>
          <span className="text-indigo-300">
            {score} {language === 'hi' ? 'अंक' : 'pts'}
          </span>
        </div>
      </div>

      <div className="mt-6 flex flex-col items-center">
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

            <p className="text-sm text-slate-300 max-w-sm mx-auto">
              {language === 'hi'
                ? 'प्रत्येक स्तर पर एक नया टाइल जुड़ता है। कठिन स्तर पर तेज़ गति और 1.5x अंक मिलते हैं।'
                : 'Each level adds another tile. Higher difficulty increases grid size, speed, and score multiplier.'}
            </p>
            <button
              type="button"
              onClick={handleStartGame}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-indigo-600 px-6 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>{language === 'hi' ? 'खेल शुरू करें' : 'Start Game'}</span>
            </button>
          </div>
        )}

        {(phase === 'showing' || phase === 'input') && (
          <div className="w-full max-w-xs space-y-4">
            <p className="text-center text-xs font-medium text-indigo-300" role="status">
              {phase === 'showing'
                ? language === 'hi'
                  ? 'ध्यान से देखें...'
                  : 'Watch the pattern...'
                : language === 'hi'
                  ? `आपकी बारी (${userStep}/${sequence.length})`
                  : `Your turn (${userStep}/${sequence.length})`}
            </p>

            <div
              className="grid gap-2.5"
              style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: totalCells }).map((_, idx) => {
                const isLit = activeTile === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={phase !== 'input'}
                    onClick={() => handleTileTap(idx)}
                    aria-label={`Tile ${idx + 1}`}
                    className={`aspect-square min-h-[48px] rounded-xl border transition-all duration-150 ${
                      isLit
                        ? 'scale-[0.97] border-blue-300 bg-indigo-500 shadow-lg shadow-indigo-500/40'
                        : 'border-white/10 bg-[#131C33] hover:border-indigo-400/40 active:scale-95'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="py-6 text-center space-y-4">
            <p className="text-2xl font-bold text-white tabular-nums">
              {score} {language === 'hi' ? 'अंक' : 'Points'}
            </p>
            <p className="text-sm text-slate-300 tabular-nums">
              {language === 'hi'
                ? `स्तर ${level} तक पहुँचे · सटीकता ${accuracy}% · ${copy.difficulties[difficulty]}`
                : `Reached Level ${level} · Accuracy ${accuracy}% · ${copy.difficulties[difficulty]}`}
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
    </div>
  );
};
