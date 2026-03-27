'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { StatusBadge } from '@/components/status-badge';
import { BubbleViewer } from '@/components/bubble-viewer';
import Link from 'next/link';
import {
  ArrowLeft, Download, AlertTriangle, Users, BarChart3, ChevronRight,
  CheckCircle2, XCircle, Eye, ScanLine, Pencil, X, Save, FileText
} from 'lucide-react';
import dynamic from 'next/dynamic';

const ScanCharts = dynamic(
  () => import('@/components/scan-charts').catch(() => {
    return { default: () => <div className="text-center text-muted-foreground py-8">Impossibile caricare i grafici. Ricarica la pagina.</div> };
  }),
  { ssr: false, loading: () => <div className="flex justify-center py-8"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div> }
);

export default function ScanDetailPage() {
  const params = useParams();
  const scanId = params?.id;
  const [scan, setScan] = useState<any>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState('pageNumber');
  const [filterStatus, setFilterStatus] = useState('');
  const [expandedStudent, setExpandedStudent] = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [scanRes, studentsRes, statsRes] = await Promise.all([
        fetch(`/api/scans/${scanId}`),
        fetch(`/api/scans/${scanId}/students?sort=${sortBy}&order=asc${filterStatus ? `&status=${filterStatus}` : ''}`),
        fetch(`/api/scans/${scanId}/statistics`),
      ]);
      const scanData = await scanRes.json();
      const studentsData = await studentsRes.json();
      const statsData = await statsRes.json();
      setScan(scanData);
      setStudents(Array.isArray(studentsData) ? studentsData : []);
      setStats(statsData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [scanId, sortBy, filterStatus]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleExport = () => {
    const a = document.createElement('a');
    a.href = `/api/scans/${scanId}/export`;
    a.download = `risultati_scan_${scanId}.csv`;
    a.click();
  };

  if (loading) {
    return <AppShell><div className="space-y-4">{[1, 2, 3].map((i) => <div key={i} className="h-24 bg-gray-100 rounded-xl animate-pulse" />)}</div></AppShell>;
  }

  const scanStats = scan?.stats ?? stats ?? {};
  const template = scan?.template;
  const optionLabels = template?.optionLabels?.split(',')?.map((s: string) => s?.trim()) ?? ['A', 'B', 'C', 'D'];
  const flaggedCount = students.filter((s: any) => s?.status === 'needs_review')?.length ?? 0;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/scans" className="p-2 rounded-lg hover:bg-gray-100 transition">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold">{scan?.fileName ?? 'Scansione'}</h1>
              <p className="text-muted-foreground text-sm">{template?.name ?? ''} • <StatusBadge status={scan?.status ?? 'uploaded'} /></p>
            </div>
          </div>
          <div className="flex gap-2">
            {flaggedCount > 0 && (
              <Link
                href={`/scans/${scanId}/review`}
                className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-medium hover:bg-amber-600 transition"
              >
                <AlertTriangle className="w-4 h-4" />
                Rivedi ({flaggedCount})
              </Link>
            )}
            <button
              onClick={handleExport}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium hover:bg-gray-50 transition"
            >
              <Download className="w-4 h-4" />
              Esporta CSV
            </button>
          </div>
        </div>

        {/* Stats cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { label: 'Studenti', value: scanStats?.totalStudents ?? 0, icon: Users, color: 'text-blue-600 bg-blue-50' },
            { label: 'Media', value: `${(scanStats?.avgScore ?? 0)?.toFixed?.(1)}`, icon: BarChart3, color: 'text-teal-600 bg-teal-50' },
            { label: 'Valutati', value: scanStats?.graded ?? 0, icon: CheckCircle2, color: 'text-green-600 bg-green-50' },
            { label: 'Da Rivedere', value: scanStats?.needsReview ?? flaggedCount, icon: AlertTriangle, color: 'text-amber-600 bg-amber-50' },
            { label: 'Errori', value: scanStats?.errors ?? 0, icon: XCircle, color: 'text-red-600 bg-red-50' },
          ].map((s) => (
            <div key={s.label} className="bg-white rounded-xl p-4 shadow-sm">
              <div className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${s.color}`}>
                  <s.icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xl font-bold">{s.value}</p>
                  <p className="text-[10px] text-muted-foreground">{s.label}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {stats && <ScanCharts stats={stats} />}

        {/* Students table */}
        <div className="bg-white rounded-xl shadow-sm">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-semibold">Studenti</h3>
            <div className="flex gap-2">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-2 py-1 text-xs rounded-lg border border-gray-200"
              >
                <option value="">Tutti</option>
                <option value="graded">Valutati</option>
                <option value="needs_review">Da Rivedere</option>
                <option value="error">Errori</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-2 py-1 text-xs rounded-lg border border-gray-200"
              >
                <option value="pageNumber">Pagina</option>
                <option value="score">Punteggio</option>
                <option value="candidateNumber">Candidato</option>
                <option value="flagged">Segnalate</option>
              </select>
            </div>
          </div>
          <div className="divide-y divide-gray-50">
            {students.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground text-center">Nessuno studente trovato</p>
            ) : (
              students.map((student: any) => {
                const pageNums = (() => {
                  try { return JSON.parse(student?.pageNumbers ?? '[]'); } catch { return [student?.pageNumber]; }
                })();
                const studentName = [student?.firstName, student?.lastName].filter(Boolean).join(' ');
                return (
                  <div key={student?.id}>
                    <div className="flex items-center">
                      <button
                        onClick={() => setExpandedStudent(expandedStudent === student?.id ? null : student?.id)}
                        className="flex-1 flex items-center justify-between px-5 py-3 hover:bg-gray-50 transition text-left"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-xs font-mono">
                            {pageNums.length > 1 ? pageNums.join(',') : (student?.pageNumber ?? '?')}
                          </div>
                          <div>
                            <p className="text-sm font-medium">
                              {studentName ? (
                                <>{studentName} <span className="text-muted-foreground font-normal">({student?.candidateNumber ?? 'N/A'})</span></>
                              ) : (
                                <>Candidato: {student?.candidateNumber ?? <span className="text-muted-foreground italic">N/A</span>}</>
                              )}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {pageNums.length > 1 && <><FileText className="w-3 h-3 inline mr-0.5" />Pag. {pageNums.join(', ')} • </>}
                              Punteggio: {student?.totalScore ?? 0}/{student?.maxScore ?? template?.totalQuestions ?? 100} •{' '}
                              Risposte: {student?.totalAnswered ?? 0} •{' '}
                              Segnalate: {student?.totalFlagged ?? 0}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={student?.status ?? 'graded'} />
                          <ChevronRight className={`w-4 h-4 transition-transform ${expandedStudent === student?.id ? 'rotate-90' : ''}`} />
                        </div>
                      </button>
                    </div>
                    {expandedStudent === student?.id && (
                      <StudentDetail student={student} optionLabels={optionLabels} onUpdate={fetchData} />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function StudentDetail({ student, optionLabels, onUpdate }: { student: any; optionLabels: string[]; onUpdate: () => void }) {
  const [allAnswers, setAllAnswers] = useState<any[]>([]);
  const [loadingAnswers, setLoadingAnswers] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editData, setEditData] = useState({
    firstName: student?.firstName ?? '',
    lastName: student?.lastName ?? '',
    candidateNumber: student?.candidateNumber ?? '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/scans/${student?.scanId}`)
      .then((r) => r.json())
      .then((scan: any) => {
        const s = scan?.students?.find((st: any) => st?.id === student?.id);
        setAllAnswers(s?.answers ?? []);
      })
      .catch(console.error)
      .finally(() => setLoadingAnswers(false));
  }, [student?.id, student?.scanId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await fetch(`/api/students/${student?.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editData),
      });
      setEditing(false);
      onUpdate?.();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  if (loadingAnswers) return <div className="px-5 py-3"><div className="h-20 bg-gray-100 animate-pulse rounded-lg" /></div>;

  const flaggedAnswers = allAnswers.filter((a: any) => a?.isFlagged);
  const pageNums = (() => {
    try { return JSON.parse(student?.pageNumbers ?? '[]'); } catch { return [student?.pageNumber]; }
  })();

  return (
    <div className="px-5 py-4 bg-gray-50 border-t border-gray-100 space-y-4">
      {/* Student info & edit */}
      <div className="bg-white rounded-lg p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-sm font-semibold flex items-center gap-2">
            <Users className="w-4 h-4" />
            Dati Studente
          </h4>
          {!editing ? (
            <button
              onClick={() => setEditing(true)}
              className="flex items-center gap-1 px-2 py-1 text-xs rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700 transition"
            >
              <Pencil className="w-3 h-3" /> Modifica
            </button>
          ) : (
            <div className="flex gap-1">
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-1 px-2 py-1 text-xs rounded-md bg-primary text-white hover:bg-primary/90 transition disabled:opacity-50"
              >
                <Save className="w-3 h-3" /> {saving ? 'Salvo...' : 'Salva'}
              </button>
              <button
                onClick={() => { setEditing(false); setEditData({ firstName: student?.firstName ?? '', lastName: student?.lastName ?? '', candidateNumber: student?.candidateNumber ?? '' }); }}
                className="flex items-center gap-1 px-2 py-1 text-xs rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700 transition"
              >
                <X className="w-3 h-3" /> Annulla
              </button>
            </div>
          )}
        </div>
        {editing ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[10px] text-muted-foreground font-medium">Nome</label>
              <input
                value={editData.firstName}
                onChange={(e) => setEditData(d => ({ ...d, firstName: e.target.value }))}
                className="w-full mt-0.5 px-2 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="Nome"
              />
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground font-medium">Cognome</label>
              <input
                value={editData.lastName}
                onChange={(e) => setEditData(d => ({ ...d, lastName: e.target.value }))}
                className="w-full mt-0.5 px-2 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="Cognome"
              />
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground font-medium">Numero Candidato</label>
              <input
                value={editData.candidateNumber}
                onChange={(e) => setEditData(d => ({ ...d, candidateNumber: e.target.value }))}
                className="w-full mt-0.5 px-2 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="Numero candidato"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div>
              <span className="text-[10px] text-muted-foreground block">Nome</span>
              <span className="font-medium">{student?.firstName || <span className="text-muted-foreground italic">—</span>}</span>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground block">Cognome</span>
              <span className="font-medium">{student?.lastName || <span className="text-muted-foreground italic">—</span>}</span>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground block">N° Candidato</span>
              <span className="font-medium">{student?.candidateNumber || <span className="text-muted-foreground italic">—</span>}</span>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground block">Pagine</span>
              <span className="font-medium">{pageNums.join(', ')}</span>
            </div>
          </div>
        )}
      </div>

      {/* Flagged answers */}
      {flaggedAnswers.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-amber-700 mb-2 flex items-center gap-1">
            <AlertTriangle className="w-4 h-4" />
            Risposte Segnalate ({flaggedAnswers.length})
          </h4>
          <div className="grid gap-3 sm:grid-cols-2">
            {flaggedAnswers.map((answer: any) => {
              let fillPct: Record<string, number> = {};
              try { fillPct = JSON.parse(answer?.fillPercentages ?? '{}'); } catch {}
              return (
                <FlaggedAnswerCard
                  key={answer?.id}
                  answer={answer}
                  fillPercentages={fillPct}
                  optionLabels={optionLabels}
                  onUpdate={onUpdate}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* All answers grid */}
      <div>
        <h4 className="text-sm font-semibold mb-2">Tutte le Risposte</h4>
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1">
          {allAnswers.map((a: any) => (
            <div
              key={a?.id}
              className={`text-center py-1 px-0.5 rounded text-[10px] font-mono ${
                a?.isFlagged
                  ? 'bg-amber-100 text-amber-800'
                  : a?.isCorrect === true
                  ? 'bg-green-100 text-green-800'
                  : a?.isCorrect === false
                  ? 'bg-red-100 text-red-800'
                  : 'bg-gray-100 text-gray-500'
              }`}
              title={`D${a?.questionNumber}: ${a?.manualOverride ?? a?.detectedOption ?? '-'}`}
            >
              {a?.questionNumber}:{a?.manualOverride ?? a?.detectedOption ?? '-'}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function FlaggedAnswerCard({ answer, fillPercentages, optionLabels, onUpdate }: any) {
  const [overriding, setOverriding] = useState(false);
  const [aiVerifying, setAiVerifying] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);

  const handleOverride = async (option: string) => {
    setOverriding(true);
    try {
      await fetch(`/api/answers/${answer?.id}/override`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ manualOverride: option, reviewed: true }),
      });
      onUpdate?.();
    } catch (err) {
      console.error(err);
    } finally {
      setOverriding(false);
    }
  };

  const handleAiVerify = async () => {
    setAiVerifying(true);
    try {
      const res = await fetch(`/api/answers/${answer?.id}/ai-verify`, { method: 'POST' });
      const data = await res.json();
      setAiResult(data);
    } catch (err) {
      console.error(err);
    } finally {
      setAiVerifying(false);
    }
  };

  return (
    <div className="bg-white rounded-lg p-3 shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-semibold">D{answer?.questionNumber}</span>
        <StatusBadge status={answer?.manuallyReviewed ? 'graded' : 'needs_review'} />
      </div>
      <BubbleViewer
        fillPercentages={fillPercentages}
        detectedOption={answer?.detectedOption}
        flagReason={answer?.flagReason}
        confidence={answer?.confidence}
        manualOverride={answer?.manualOverride}
        optionLabels={optionLabels}
      />
      {aiResult && (
        <div className="mt-2 p-2 rounded bg-blue-50 text-xs">
          <span className="font-medium">AI suggerisce: {aiResult?.suggestedOption ?? 'N/A'}</span>
          <span className="text-muted-foreground ml-1">({((aiResult?.confidence ?? 0) * 100)?.toFixed?.(0)}%)</span>
          {aiResult?.reasoning && <p className="text-muted-foreground mt-0.5">{aiResult.reasoning}</p>}
        </div>
      )}
      <div className="flex items-center gap-1 mt-2">
        {optionLabels.map((opt: string) => (
          <button
            key={opt}
            onClick={() => handleOverride(opt)}
            disabled={overriding}
            className={`flex-1 py-1.5 rounded text-xs font-medium transition ${
              answer?.manualOverride === opt
                ? 'bg-purple-500 text-white'
                : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
            }`}
          >
            {opt}
          </button>
        ))}
        <button
          onClick={handleAiVerify}
          disabled={aiVerifying}
          className="px-2 py-1.5 rounded bg-blue-100 text-blue-700 text-xs font-medium hover:bg-blue-200 transition disabled:opacity-50"
          title="Verifica AI"
        >
          {aiVerifying ? '...' : 'AI'}
        </button>
      </div>
    </div>
  );
}
