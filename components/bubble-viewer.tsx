'use client';

import { cn } from '@/lib/utils';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';

interface BubbleViewerProps {
  fillPercentages: Record<string, number>;
  detectedOption: string | null;
  correctOption?: string | null;
  flagReason?: string | null;
  confidence?: number | null;
  manualOverride?: string | null;
  optionLabels?: string[];
}

const flagLabels: Record<string, string> = {
  multiple_marks: 'Segni multipli',
  low_confidence: 'Bassa confidenza',
  erasure_detected: 'Cancellatura rilevata',
};

export function BubbleViewer({
  fillPercentages,
  detectedOption,
  correctOption,
  flagReason,
  confidence,
  manualOverride,
  optionLabels,
}: BubbleViewerProps) {
  const labels = optionLabels ?? ['A', 'B', 'C', 'D'];
  const safeFill = fillPercentages ?? {};
  const finalAnswer = manualOverride ?? detectedOption;
  const isCorrect = correctOption ? finalAnswer === correctOption : null;

  return (
    <div className="space-y-2">
      {flagReason && (
        <div className="flex items-center gap-1.5 text-xs text-amber-600">
          <AlertTriangle className="w-3.5 h-3.5" />
          {flagLabels[flagReason] ?? flagReason}
        </div>
      )}
      <div className="flex gap-2">
        {labels.map((opt: string) => {
          const fill = safeFill[opt] ?? 0;
          const isDetected = opt === detectedOption;
          const isOverride = opt === manualOverride;
          const isCorrectOpt = opt === correctOption;
          return (
            <div key={opt} className="flex flex-col items-center gap-1 min-w-[40px]">
              <span className="text-[10px] font-medium text-muted-foreground">{opt}</span>
              <div className="w-8 h-20 bg-gray-100 rounded-md relative overflow-hidden">
                <div
                  className={cn(
                    'absolute bottom-0 left-0 right-0 rounded-b-md transition-all',
                    fill > 70 ? 'bg-blue-500' : fill > 20 ? 'bg-amber-400' : 'bg-gray-300'
                  )}
                  style={{ height: `${Math.min(fill, 100)}%` }}
                />
              </div>
              <span className="text-[10px] font-mono">{fill?.toFixed?.(0) ?? '0'}%</span>
              <div className="flex gap-0.5">
                {isDetected && (
                  <div className={cn(
                    'w-2 h-2 rounded-full',
                    isCorrectOpt ? 'bg-green-500' : correctOption ? 'bg-red-500' : 'bg-blue-500'
                  )} />
                )}
                {isOverride && <div className="w-2 h-2 rounded-full bg-purple-500" />}
                {isCorrectOpt && !isDetected && <div className="w-2 h-2 rounded-full bg-green-500 ring-2 ring-green-200" />}
              </div>
            </div>
          );
        })}
      </div>
      {confidence != null && (
        <div className="text-[10px] text-muted-foreground">
          Confidenza: {((confidence ?? 0) * 100)?.toFixed?.(0)}%
        </div>
      )}
      {isCorrect != null && (
        <div className={cn('flex items-center gap-1 text-xs font-medium', isCorrect ? 'text-green-600' : 'text-red-600')}>
          {isCorrect ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
          {isCorrect ? 'Corretto' : 'Errato'}
        </div>
      )}
    </div>
  );
}
