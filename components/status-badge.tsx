'use client';

import { cn } from '@/lib/utils';
import { CheckCircle2, AlertTriangle, XCircle, Loader2, Clock } from 'lucide-react';

const statusConfig: Record<string, { label: string; color: string; icon: any }> = {
  uploaded: { label: 'Caricato', color: 'bg-blue-50 text-blue-700', icon: Clock },
  processing: { label: 'In elaborazione', color: 'bg-yellow-50 text-yellow-700', icon: Loader2 },
  completed: { label: 'Completato', color: 'bg-green-50 text-green-700', icon: CheckCircle2 },
  graded: { label: 'Valutato', color: 'bg-green-50 text-green-700', icon: CheckCircle2 },
  needs_review: { label: 'Da rivedere', color: 'bg-amber-50 text-amber-700', icon: AlertTriangle },
  error: { label: 'Errore', color: 'bg-red-50 text-red-700', icon: XCircle },
};

export function StatusBadge({ status }: { status: string }) {
  const cfg = statusConfig[status] ?? statusConfig.error;
  const Icon = cfg?.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium', cfg?.color)}>
      {Icon && <Icon className={cn('w-3.5 h-3.5', status === 'processing' && 'animate-spin')} />}
      {cfg?.label ?? status}
    </span>
  );
}
