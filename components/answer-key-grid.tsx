'use client';

import { useState, useCallback } from 'react';
import { cn } from '@/lib/utils';

interface AnswerKeyGridProps {
  totalQuestions: number;
  optionLabels: string[];
  answers: Record<string, string>;
  onChange: (questionNum: number, option: string) => void;
  readOnly?: boolean;
}

export function AnswerKeyGrid({ totalQuestions, optionLabels, answers, onChange, readOnly }: AnswerKeyGridProps) {
  const [focusedQ, setFocusedQ] = useState<number | null>(null);
  const safeLabels = optionLabels ?? ['A', 'B', 'C', 'D'];
  const safeAnswers = answers ?? {};
  const filled = Object.keys(safeAnswers)?.length ?? 0;

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, qNum: number) => {
      if (readOnly) return;
      const key = e.key?.toUpperCase();
      if (safeLabels.includes(key)) {
        onChange(qNum, key);
        if (qNum < totalQuestions) setFocusedQ(qNum + 1);
      } else if (e.key === 'ArrowDown' && qNum < totalQuestions) {
        setFocusedQ(qNum + 1);
      } else if (e.key === 'ArrowUp' && qNum > 1) {
        setFocusedQ(qNum - 1);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        onChange(qNum, '');
      }
    },
    [readOnly, safeLabels, onChange, totalQuestions]
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-muted-foreground">
          {filled}/{totalQuestions} compilate
        </span>
        <div className="w-32 h-2 rounded-full bg-gray-100 overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all"
            style={{ width: `${totalQuestions > 0 ? (filled / totalQuestions) * 100 : 0}%` }}
          />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1 max-h-[500px] overflow-y-auto pr-2">
        {Array.from({ length: totalQuestions }, (_, i) => i + 1).map((qNum) => (
          <div
            key={qNum}
            className={cn(
              'flex items-center gap-2 py-1 px-2 rounded-md transition-all',
              focusedQ === qNum && 'bg-primary/5'
            )}
            tabIndex={0}
            onFocus={() => setFocusedQ(qNum)}
            onKeyDown={(e) => handleKeyDown(e, qNum)}
          >
            <span className="w-8 text-right text-xs font-mono text-muted-foreground">{qNum}.</span>
            <div className="flex gap-1">
              {safeLabels.map((opt: string) => (
                <button
                  key={opt}
                  type="button"
                  disabled={readOnly}
                  onClick={() => {
                    if (!readOnly) {
                      onChange(qNum, safeAnswers[String(qNum)] === opt ? '' : opt);
                    }
                  }}
                  className={cn(
                    'w-7 h-7 rounded-full text-xs font-medium transition-all',
                    safeAnswers[String(qNum)] === opt
                      ? 'bg-primary text-white shadow-sm'
                      : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                  )}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
