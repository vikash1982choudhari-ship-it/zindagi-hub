import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Delete, HelpCircle, RotateCcw } from 'lucide-react';
import { WORD_PUZZLES } from '../../data/wordPuzzles';
import type { Language } from '../../types';

interface WordSparkGameProps {
  language: Language;
  onStartSession?: () => void;
  onRecordLocal?: (score: number, accuracy: number) => void;
  onFinish: (score: number, accuracy: number) => Promise<{ ok: boolean; error?: string } | void>;
}

type LetterState = 'correct' | 'present' | 'absent' | 'empty';

const KEY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

function evaluateGuess(guess: string, target: string): LetterState[] {
  const result: LetterState[] = Array(5).fill('absent');
  const remaining: Record<string, number> = {};

  for (let i = 0; i < 5; i++) {
    if (guess[i] === target[i]) {
      result[i] = 'correct';
    } else {
      remaining[target[i]] = (remaining[target[i]] || 0) + 1;
    }
  }

  for (let i = 0; i < 5; i++) {
    if (result[i] === 'correct') continue;
    const ch = guess[i];
    if (remaining[ch] && remaining[ch] > 0) {
      result[i] = 'present';
      remaining[ch] -= 1;
    }
  }

  return result;
}

export const WordSparkGame: React.FC<WordSparkGameProps> = ({
  language,
  onStartSession,
  onRecordLocal,
  onFinish,
}) => {
  const [puzzleIdx, setPuzzleIdx] = useState(() => Math.floor(Math.random() * WORD_PUZZLES.length));
  const [guesses, setGuesses] = useState<string[]>([]);
  const [currentGuess, setCurrentGuess] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [roundCounter, setRoundCounter] = useState(0);
  const recordedRef = useRef(false);

  useEffect(() => {
    onStartSession?.();
  }, [roundCounter, onStartSession]);

  const puzzle = WORD_PUZZLES[puzzleIdx];
  const won = guesses.includes(puzzle.word);
  const lost = !won && guesses.length >= 6;
  const gameOver = won || lost;

  const finalScore = won ? Math.max(80, (7 - guesses.length) * 45 - (showHint ? 20 : 0)) : 0;
  const accuracy = won ? Math.round(((7 - guesses.length) / 6) * 100) : 0;

  useEffect(() => {
    if (gameOver && !recordedRef.current) {
      recordedRef.current = true;
      onRecordLocal?.(finalScore, accuracy);
    }
  }, [accuracy, finalScore, gameOver, onRecordLocal]);

  const resetGame = () => {
    setPuzzleIdx((prev) => (prev + 1 + Math.floor(Math.random() * 5)) % WORD_PUZZLES.length);
    setGuesses([]);
    setCurrentGuess('');
    setShowHint(false);
    setStatusMsg('');
    setSaved(false);
    setSubmitting(false);
    setSubmitError('');
    setRoundCounter((c) => c + 1);
    recordedRef.current = false;
  };

  const handleKeyPress = useCallback(
    (key: string) => {
      if (gameOver) return;
      setStatusMsg('');

      if (key === 'BACK' || key === 'Backspace') {
        setCurrentGuess((prev) => prev.slice(0, -1));
        return;
      }

      if (key === 'ENTER' || key === 'Enter') {
        if (currentGuess.length !== 5) {
          setStatusMsg(
            language === 'hi' ? 'कृपया पूरे 5 अक्षर भरें।' : 'Please enter all 5 letters.'
          );
          return;
        }
        setGuesses((prev) => [...prev, currentGuess]);
        setCurrentGuess('');
        return;
      }

      if (/^[A-Z]$/.test(key) && currentGuess.length < 5) {
        setCurrentGuess((prev) => prev + key);
      }
    },
    [currentGuess, gameOver, language]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        e.target instanceof HTMLElement &&
        ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(e.target.tagName) &&
        e.key === 'Enter'
      ) {
        return;
      }
      if (e.key === 'Enter' || e.key === 'Backspace') {
        handleKeyPress(e.key);
      } else {
        const up = e.key.toUpperCase();
        if (/^[A-Z]$/.test(up)) handleKeyPress(up);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyPress]);

  const keyStates: Record<string, LetterState> = {};
  guesses.forEach((g) => {
    const evalRow = evaluateGuess(g, puzzle.word);
    g.split('').forEach((ch, idx) => {
      const st = evalRow[idx];
      const prev = keyStates[ch];
      if (st === 'correct') keyStates[ch] = 'correct';
      else if (st === 'present' && prev !== 'correct') keyStates[ch] = 'present';
      else if (!prev) keyStates[ch] = 'absent';
    });
  });

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0D1426] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div>
          <h3 className="text-lg font-semibold text-white">
            {language === 'hi' ? 'वर्ड स्पार्क (5-अक्षर पहेली)' : 'Word Spark (5-Letter Puzzle)'}
          </h3>
          <p className="text-xs text-slate-400">
            {language === 'hi'
              ? 'हरा = सही स्थान · पीला = शब्द में मौजूद · ग्रे = नहीं है'
              : 'Green = exact spot · Amber = wrong spot · Slate = not in word'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowHint((v) => !v)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-indigo-500/10 px-3 text-xs font-medium text-indigo-200 hover:bg-indigo-500/20"
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{language === 'hi' ? 'संकेत देखें' : 'Hint'}</span>
        </button>
      </div>

      {showHint && (
        <div className="mt-3 rounded-xl border border-indigo-400/20 bg-indigo-500/10 px-3.5 py-2.5 text-xs text-indigo-100">
          {language === 'hi' ? puzzle.hintHi : puzzle.hintEn}
        </div>
      )}

      {/* 6x5 Board */}
      <div className="mx-auto mt-5 max-w-[290px] space-y-2">
        {Array.from({ length: 6 }).map((_, rowIdx) => {
          const isSubmitted = rowIdx < guesses.length;
          const isCurrent = rowIdx === guesses.length && !gameOver;
          const rowWord = isSubmitted ? guesses[rowIdx] : isCurrent ? currentGuess : '';
          const states = isSubmitted ? evaluateGuess(rowWord, puzzle.word) : Array(5).fill('empty');

          return (
            <div key={rowIdx} className="grid grid-cols-5 gap-2">
              {Array.from({ length: 5 }).map((__, colIdx) => {
                const char = rowWord[colIdx] || '';
                const st = states[colIdx];
                const cellClass =
                  st === 'correct'
                    ? 'border-emerald-400 bg-emerald-600/80 text-white'
                    : st === 'present'
                      ? 'border-amber-400 bg-amber-600/80 text-white'
                      : st === 'absent'
                        ? 'border-slate-700 bg-slate-800/80 text-slate-300'
                        : char
                          ? 'border-indigo-400/60 bg-[#131C33] text-white'
                          : 'border-white/10 bg-[#070B14] text-slate-400';

                return (
                  <div
                    key={colIdx}
                    className={`flex aspect-square items-center justify-center rounded-xl border text-lg font-bold tracking-wider transition-colors ${cellClass}`}
                  >
                    {char}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {statusMsg && (
        <p className="mt-3 text-center text-xs text-amber-300" role="status">
          {statusMsg}
        </p>
      )}

      {gameOver && (
        <div className="mt-5 rounded-xl border border-white/10 bg-[#070B14] p-4 text-center space-y-3">
          <p className="text-sm font-semibold text-white">
            {won
              ? language === 'hi'
                ? `शाबाश! शब्द "${puzzle.word}" ${guesses.length} प्रयासों में मिला (${finalScore} अंक)`
                : `Solved "${puzzle.word}" in ${guesses.length} tries (${finalScore} pts)`
              : language === 'hi'
                ? `प्रयास समाप्त — सही शब्द था: ${puzzle.word}`
                : `Out of tries — the word was ${puzzle.word}`}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {won && !saved && (
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  setSubmitError('');
                  const res = await onFinish(finalScore, accuracy);
                  setSubmitting(false);
                  if (res && !res.ok) {
                    setSubmitError(res.error || 'Could not save score.');
                  } else {
                    setSaved(true);
                  }
                }}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                <Award className="h-4 w-4" aria-hidden="true" />
                <span>{language === 'hi' ? 'लीडरबोर्ड पर सहेजें' : 'Save Score'}</span>
              </button>
            )}
            {saved && (
              <span className="text-xs font-semibold text-emerald-300">
                {language === 'hi' ? 'स्कोर सहेजा गया!' : 'Score saved!'}
              </span>
            )}
            <button
              type="button"
              onClick={resetGame}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 text-xs font-semibold text-white hover:bg-white/[0.09]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{language === 'hi' ? 'अगला शब्द' : 'Next Word'}</span>
            </button>
          </div>
          {submitError && (
            <p className="text-xs text-amber-300" role="status">
              {submitError}
            </p>
          )}
        </div>
      )}

      {/* Touch Keyboard */}
      <div className="mx-auto mt-5 max-w-md space-y-1.5">
        {KEY_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="flex justify-center gap-1">
            {row.map((k) => {
              const st = keyStates[k];
              const isAction = k === 'ENTER' || k === 'BACK';
              const keyBg =
                st === 'correct'
                  ? 'bg-emerald-600 text-white border-emerald-400'
                  : st === 'present'
                    ? 'bg-amber-600 text-white border-amber-400'
                    : st === 'absent'
                      ? 'bg-slate-800 text-slate-400 border-slate-700'
                      : 'bg-[#131C33] text-slate-100 border-white/10 hover:bg-white/10';

              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleKeyPress(k)}
                  className={`flex min-h-[44px] items-center justify-center rounded-lg border text-xs font-semibold transition active:scale-95 ${keyBg} ${
                    isAction ? 'px-2 sm:px-3.5 shrink-0' : 'flex-1 min-w-0 max-w-[38px] px-0.5'
                  }`}
                >
                  {k === 'BACK' ? <Delete className="h-4 w-4" /> : k}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
