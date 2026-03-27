'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { BubbleViewer } from '@/components/bubble-viewer';
import { StatusBadge } from '@/components/status-badge';
import {
  ArrowLeft, ChevronLeft, ChevronRight, SkipForward, CheckCircle2, Sparkles, Loader2
} from 'lucide-react';
import Link from 'next/link';

export default function ReviewPage() {
  const params = useParams();
  const router = useRouter();
  const scanId = params?.id;
  const [flaggedAnswers, setFlaggedAnswers] = useState<any[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [aiVerifying, setAiVerifying] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);
  const [overriding, setOverriding] = useState(false);
  const [template, setTemplate] = useState<any>(null);

  const fetchFlagged = useCallback(async () => {
    setLoading(true);
    try {
      const scanRes = await fetch(`/api/scans/${scanId}`);
      const scanData = await scanRes.json();
      setTemplate(scanData?.template);
      const allStudents = scanData?.students ?? [];
      const flagged: any[] = [];
      allStudents.forEach((student: any) => {
        (student?.answers ?? []).forEach((answer: any) => {
          if (answer?.isFlagged && !answer?.manuallyReviewed) {
            flagged.push({
              ...answer,
              candidateNumber: student?.candidateNumber ?? 'N/A',
              pageNumber: student?.pageNumber ?? 0,
            });
          }
        });
      });
      setFlaggedAnswers(flagged);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [scanId]);

  useEffect(() => { fetchFlagged(); }, [fetchFlagged]);

  const current = flaggedAnswers?.[currentIdx];
  const optionLabels = template?.optionLabels?.split(',')?.map((s: string) => s?.trim()) ?? ['A', 'B', 'C', 'D'];
  let fillPct: Record<string, number> = {};
  try { fillPct = JSON.parse(current?.fillPercentages ?? '{}'); } catch {}

  const handleOverride = async (option: string) => {
    if (!current) return;
    setOverriding(true);
    try {
      await fetch(`/api/answers/${current.id}/override`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ manualOverride: option, reviewed: true }),
      });
      setAiResult(null);
      if (currentIdx < flaggedAnswers.length - 1) {
        setCurrentIdx(currentIdx + 1);
      } else {
        fetchFlagged();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setOverriding(false);
    }
  };

  const handleSkip = async () => {
    if (!current) return;
    await fetch(`/api/answers/${current.id}/override`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ manualOverride: null, reviewed: true }),
    });
    setAiResult(null);
    if (currentIdx < flaggedAnswers.length - 1) {
      setCurrentIdx(currentIdx + 1);
    } else {
      fetchFlagged();
    }
  };

  const handleAiVerify = async () => {
    if (!current) return;
    setAiVerifying(true);
    try {
      const res = await fetch(`/api/answers/${current.id}/ai-verify`, { method: 'POST' });
      const data = await res.json();
      setAiResult(data);
    } catch (err) {
      console.error(err);
    } finally {
      setAiVerifying(false);
    }
  };

  if (loading) {
    return <AppShell><div className="h-64 bg-gray-100 rounded-xl animate-pulse" /></AppShell>;
  }

  if (flaggedAnswers.length === 0) {
    return (
      <AppShell>
        <div className="text-center py-20">
          <CheckCircle2 className="w-16 h-16 mx-auto text-green-500 mb-4" />
          <h2 className="text-2xl font-bold">Tutto Revisionato!</h2>
          <p className="text-muted-foreground mt-2">Non ci sono pi\u00f9 risposte da rivedere.</p>
          <Link
            href={`/scans/${scanId}`}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-lg font-medium mt-6 hover:bg-primary/90 transition"
          >
            Torna ai Risultati
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-xl mx-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href={`/scans/${scanId}`} className="p-2 rounded-lg hover:bg-gray-100 transition">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-xl font-bold">Revisione Manuale</h1>
              <p className="text-sm text-muted-foreground">
                {currentIdx + 1} di {flaggedAnswers.length} risposte da rivedere
              </p>
            </div>
          </div>
          <div className="w-24 h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all"
              style={{ width: `${flaggedAnswers.length > 0 ? ((currentIdx + 1) / flaggedAnswers.length) * 100 : 0}%` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">Domanda {current?.questionNumber}</h2>
              <p className="text-sm text-muted-foreground">
                Candidato: {current?.candidateNumber} • Pagina: {current?.pageNumber}
              </p>
            </div>
            <StatusBadge status="needs_review" />
          </div>

          <div className="flex justify-center">
            <BubbleViewer
              fillPercentages={fillPct}
              detectedOption={current?.detectedOption}
              flagReason={current?.flagReason}
              confidence={current?.confidence}
              manualOverride={current?.manualOverride}
              optionLabels={optionLabels}
            />
          </div>

          {/* AI verification */}
          <div className="flex justify-center">
            <button
              onClick={handleAiVerify}
              disabled={aiVerifying}
              className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg text-sm font-medium hover:bg-blue-100 transition disabled:opacity-50"
            >
              {aiVerifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {aiVerifying ? 'Verifica AI...' : 'Chiedi all\'AI'}
            </button>
          </div>

          {aiResult && (
            <div className="p-3 rounded-lg bg-blue-50">
              <p className="text-sm">
                <span className="font-semibold">AI suggerisce: </span>
                <span className="text-blue-700 font-bold">{aiResult?.suggestedOption ?? 'N/A'}</span>
                <span className="text-muted-foreground ml-1">({((aiResult?.confidence ?? 0) * 100)?.toFixed?.(0)}% confidenza)</span>
              </p>
              {aiResult?.reasoning && (
                <p className="text-xs text-muted-foreground mt-1">{aiResult.reasoning}</p>
              )}
            </div>
          )}

          {/* Override buttons */}
          <div>
            <p className="text-sm font-medium mb-2 text-center">Seleziona la risposta corretta:</p>
            <div className="flex gap-2 justify-center">
              {optionLabels.map((opt: string) => (
                <button
                  key={opt}
                  onClick={() => handleOverride(opt)}
                  disabled={overriding}
                  className="w-14 h-14 rounded-xl text-lg font-bold transition-all hover:scale-105 bg-gray-100 hover:bg-primary hover:text-white text-gray-700 disabled:opacity-50"
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* Navigation */}
          <div className="flex items-center justify-between pt-2">
            <button
              onClick={() => { setCurrentIdx(Math.max(0, currentIdx - 1)); setAiResult(null); }}
              disabled={currentIdx === 0}
              className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm hover:bg-gray-100 disabled:opacity-30 transition"
            >
              <ChevronLeft className="w-4 h-4" />
              Precedente
            </button>
            <button
              onClick={handleSkip}
              className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm text-amber-700 hover:bg-amber-50 transition"
            >
              <SkipForward className="w-4 h-4" />
              Salta
            </button>
            <button
              onClick={() => { setCurrentIdx(Math.min(flaggedAnswers.length - 1, currentIdx + 1)); setAiResult(null); }}
              disabled={currentIdx >= flaggedAnswers.length - 1}
              className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm hover:bg-gray-100 disabled:opacity-30 transition"
            >
              Successiva
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
