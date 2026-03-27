'use client';

import { useState, useEffect, useCallback } from 'react';
import { AppShell } from '@/components/app-shell';
import {
  BarChart3, TrendingUp, Target, Award, AlertTriangle, Users, Percent,
  ChevronDown, ArrowUpRight, ArrowDownRight, Minus, Info, Shield
} from 'lucide-react';
import dynamic from 'next/dynamic';

const AnalyticsCharts = dynamic(
  () => import('@/components/analytics-charts').catch(() => {
    return { default: () => <div className="text-center text-muted-foreground py-8">Impossibile caricare i grafici. Ricarica la pagina.</div> };
  }),
  { ssr: false, loading: () => <div className="flex justify-center py-8"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div> }
);

interface AnalyticsData {
  templates: { id: number; name: string; examCode: string }[];
  summary: {
    totalStudents: number;
    mean: number;
    median: number;
    stdDev: number;
    min: number;
    max: number;
    maxPossible: number;
    meanPercent: number;
    passRate: number;
  } | null;
  scoreDistribution: { range: string; count: number }[];
  percentileData: { score: number; percentile: number }[];
  itemAnalysis: {
    questionNumber: number;
    difficulty: number;
    discrimination: number;
    pointBiserial: number;
    correctRate: number;
    wrongRate: number;
    blankRate: number;
    flaggedRate: number;
    total: number;
  }[];
  distractorAnalysis: {
    questionNumber: number;
    correctOption: string;
    optionCounts: Record<string, number>;
    total: number;
  }[];
  crossExamComparison: {
    templateId: number;
    name: string;
    count: number;
    avgScore: number;
    medianScore: number;
    stdDev: number;
    minScore: number;
    maxScore: number;
    avgPercent: number;
    passRate: number;
  }[];
  topBottom: {
    top: { candidateNumber: string; score: number; maxScore: number; percent: number; answered: number; flagged: number }[];
    bottom: { candidateNumber: string; score: number; maxScore: number; percent: number; answered: number; flagged: number }[];
  } | null;
  reliability: {
    kr20: number;
    k: number;
    interpretation: string;
  } | null;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [activeTab, setActiveTab] = useState<string>('overview');

  const fetchData = useCallback(() => {
    setLoading(true);
    const url = selectedTemplate
      ? `/api/analytics?templateId=${selectedTemplate}`
      : '/api/analytics';
    fetch(url)
      .then(r => r.json())
      .then(d => setData(d))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [selectedTemplate]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const tabs = [
    { id: 'overview', label: 'Panoramica', icon: BarChart3 },
    { id: 'items', label: 'Analisi Item', icon: Target },
    { id: 'distractors', label: 'Distrattori', icon: AlertTriangle },
    { id: 'ranking', label: 'Classifica', icon: Award },
  ];

  const s = data?.summary;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <TrendingUp className="w-6 h-6 text-primary" />
              Analisi Avanzate
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Statistiche approfondite, analisi degli item e affidabilità del test
            </p>
          </div>
          <div className="relative">
            <select
              value={selectedTemplate}
              onChange={e => setSelectedTemplate(e.target.value)}
              className="appearance-none bg-white border border-gray-200 rounded-lg px-4 py-2 pr-10 text-sm font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary min-w-[200px]"
            >
              <option value="">Tutti gli esami</option>
              {data?.templates?.map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[1,2,3,4].map(i => <div key={i} className="h-28 rounded-xl bg-gray-100 animate-pulse" />)}
            </div>
            <div className="h-64 rounded-xl bg-gray-100 animate-pulse" />
          </div>
        ) : !s ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <BarChart3 className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">Nessun dato disponibile</p>
            <p className="text-sm text-muted-foreground mt-1">
              Carica e processa degli esami per vedere le analisi avanzate
            </p>
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <SummaryCard
                label="Media"
                value={`${s.mean}/${s.maxPossible}`}
                subtitle={`${s.meanPercent}%`}
                icon={BarChart3}
                color="bg-blue-50 text-blue-600"
              />
              <SummaryCard
                label="Mediana"
                value={`${s.median}`}
                subtitle={`Dev. Std: ${s.stdDev}`}
                icon={Minus}
                color="bg-purple-50 text-purple-600"
              />
              <SummaryCard
                label="Tasso Superamento"
                value={`${s.passRate}%`}
                subtitle={`≥60% del punteggio`}
                icon={Percent}
                color="bg-teal-50 text-teal-600"
              />
              <SummaryCard
                label="Affidabilità (KR-20)"
                value={data?.reliability?.kr20?.toFixed(3) ?? '—'}
                subtitle={data?.reliability?.interpretation ?? ''}
                icon={Shield}
                color={getReliabilityColor(data?.reliability?.kr20 ?? 0)}
              />
            </div>

            {/* Stats Bar */}
            <div className="bg-white rounded-xl shadow-sm px-5 py-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span><Users className="w-3.5 h-3.5 inline mr-1" />{s.totalStudents} studenti</span>
              <span>Min: <strong className="text-gray-700">{s.min}</strong></span>
              <span>Max: <strong className="text-gray-700">{s.max}</strong></span>
              <span>Range: <strong className="text-gray-700">{s.max - s.min}</strong></span>
              <span>Item: <strong className="text-gray-700">{data?.reliability?.k ?? 0}</strong></span>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium transition-all flex-1 justify-center ${
                    activeTab === tab.id
                      ? 'bg-white text-primary shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <tab.icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              ))}
            </div>

            {/* Tab Content */}
            {activeTab === 'overview' && (
              <AnalyticsCharts
                section="overview"
                scoreDistribution={data?.scoreDistribution ?? []}
                percentileData={data?.percentileData ?? []}
                crossExamComparison={data?.crossExamComparison ?? []}
                itemAnalysis={data?.itemAnalysis ?? []}
              />
            )}

            {activeTab === 'items' && (
              <ItemAnalysisSection items={data?.itemAnalysis ?? []} />
            )}

            {activeTab === 'distractors' && (
              <DistractorSection distractors={data?.distractorAnalysis ?? []} />
            )}

            {activeTab === 'ranking' && data?.topBottom && (
              <RankingSection topBottom={data.topBottom} />
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

function SummaryCard({ label, value, subtitle, icon: Icon, color }: {
  label: string; value: string; subtitle: string; icon: any; color: string;
}) {
  return (
    <div className="bg-white rounded-xl p-4 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-muted-foreground font-medium">{label}</p>
          <p className="text-xl font-bold mt-1">{value}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
        </div>
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
    </div>
  );
}

function getReliabilityColor(kr20: number): string {
  if (kr20 >= 0.8) return 'bg-green-50 text-green-600';
  if (kr20 >= 0.7) return 'bg-teal-50 text-teal-600';
  if (kr20 >= 0.6) return 'bg-amber-50 text-amber-600';
  return 'bg-red-50 text-red-600';
}

// === Item Analysis Section ===
function ItemAnalysisSection({ items }: { items: any[] }) {
  const [sortBy, setSortBy] = useState<string>('questionNumber');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const sorted = [...items].sort((a, b) => {
    const va = a[sortBy] ?? 0;
    const vb = b[sortBy] ?? 0;
    return sortDir === 'asc' ? (va > vb ? 1 : -1) : (va < vb ? 1 : -1);
  });

  const handleSort = (col: string) => {
    if (sortBy === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortBy(col); setSortDir('asc'); }
  };

  const getDifficultyBadge = (d: number) => {
    if (d >= 0.8) return { label: 'Facile', cls: 'bg-green-100 text-green-700' };
    if (d >= 0.5) return { label: 'Media', cls: 'bg-blue-100 text-blue-700' };
    if (d >= 0.3) return { label: 'Difficile', cls: 'bg-amber-100 text-amber-700' };
    return { label: 'Molto Diff.', cls: 'bg-red-100 text-red-700' };
  };

  const getDiscBadge = (d: number) => {
    if (d >= 0.4) return { label: 'Ottimo', cls: 'text-green-600' };
    if (d >= 0.3) return { label: 'Buono', cls: 'text-teal-600' };
    if (d >= 0.2) return { label: 'Accettabile', cls: 'text-amber-600' };
    return { label: 'Scarso', cls: 'text-red-600' };
  };

  // Summary counts
  const problematic = items.filter(i => i.discrimination < 0.2 || i.difficulty > 0.9 || i.difficulty < 0.1);

  return (
    <div className="space-y-4">
      {problematic.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-medium text-amber-800">
              {problematic.length} domande richiedono attenzione
            </p>
            <p className="text-xs text-amber-600 mt-0.5">
              Discriminazione bassa (&lt;0.2) o difficoltà estrema (&gt;0.9 / &lt;0.1)
            </p>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Target className="w-4 h-4" />
            Analisi Item ({items.length} domande)
          </h3>
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Info className="w-3 h-3" />
            Clicca colonna per ordinare
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground border-b border-gray-100">
                {[
                  { key: 'questionNumber', label: '#' },
                  { key: 'difficulty', label: 'Difficoltà (P)' },
                  { key: 'discrimination', label: 'Discriminaz.' },
                  { key: 'pointBiserial', label: 'Pt-Biseriale' },
                  { key: 'correctRate', label: '% Corrette' },
                  { key: 'wrongRate', label: '% Errate' },
                  { key: 'blankRate', label: '% Vuote' },
                ].map(col => (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col.key)}
                    className="px-3 py-2 text-left font-medium cursor-pointer hover:text-gray-700 whitespace-nowrap"
                  >
                    {col.label}
                    {sortBy === col.key && (sortDir === 'asc' ? ' ▲' : ' ▼')}
                  </th>
                ))}
                <th className="px-3 py-2 text-left font-medium">Valutazione</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {sorted.map(item => {
                const diff = getDifficultyBadge(item.difficulty);
                const disc = getDiscBadge(item.discrimination);
                const hasIssue = item.discrimination < 0.2 || item.difficulty > 0.9 || item.difficulty < 0.1;
                return (
                  <tr key={item.questionNumber} className={hasIssue ? 'bg-amber-50/50' : 'hover:bg-gray-50'}>
                    <td className="px-3 py-2 font-medium">D{item.questionNumber}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${diff.cls}`}>
                        {item.difficulty.toFixed(2)} · {diff.label}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`font-medium ${disc.cls}`}>
                        {item.discrimination.toFixed(2)}
                      </span>
                      <span className="text-[10px] text-muted-foreground ml-1">{disc.label}</span>
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">{item.pointBiserial.toFixed(3)}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full bg-green-500 rounded-full" style={{ width: `${item.correctRate}%` }} />
                        </div>
                        <span className="text-xs">{item.correctRate}%</span>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-xs">{item.wrongRate}%</td>
                    <td className="px-3 py-2 text-xs">{item.blankRate}%</td>
                    <td className="px-3 py-2">
                      {hasIssue ? (
                        <AlertTriangle className="w-4 h-4 text-amber-500" />
                      ) : (
                        <span className="text-green-500 text-xs">✓</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// === Distractor Analysis Section ===
function DistractorSection({ distractors }: { distractors: any[] }) {
  const [page, setPage] = useState(0);
  const perPage = 20;
  const totalPages = Math.ceil(distractors.length / perPage);
  const pageItems = distractors.slice(page * perPage, (page + 1) * perPage);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Analisi Distrattori
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Distribuzione delle risposte per opzione — la risposta corretta è evidenziata
          </p>
        </div>
        <div className="p-5 space-y-3">
          {pageItems.map(item => {
            const options = Object.entries(item.optionCounts).filter(([k]) => k !== 'blank');
            const maxCount = Math.max(...options.map(([, v]) => v as number), 1);
            const blankCount = item.optionCounts['blank'] ?? 0;
            return (
              <div key={item.questionNumber} className="border border-gray-100 rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">D{item.questionNumber}</span>
                  <span className="text-[10px] text-muted-foreground">
                    Risposta corretta: <strong className="text-green-600">{item.correctOption}</strong>
                    {blankCount > 0 && ` • ${blankCount} vuote`}
                  </span>
                </div>
                <div className="flex gap-2">
                  {options.map(([opt, count]) => {
                    const c = count as number;
                    const pct = item.total > 0 ? Math.round((c / item.total) * 100) : 0;
                    const isCorrect = opt === item.correctOption;
                    return (
                      <div key={opt} className="flex-1">
                        <div className="flex items-end gap-1 h-12">
                          <div
                            className={`w-full rounded-t transition-all ${
                              isCorrect ? 'bg-green-400' : 'bg-gray-200'
                            }`}
                            style={{ height: `${maxCount > 0 ? (c / maxCount) * 100 : 0}%`, minHeight: c > 0 ? '4px' : '0' }}
                          />
                        </div>
                        <div className="text-center mt-1">
                          <span className={`text-xs font-medium ${isCorrect ? 'text-green-600' : 'text-gray-600'}`}>
                            {opt}
                          </span>
                          <p className="text-[10px] text-muted-foreground">{pct}%</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              Pagina {page + 1} di {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                disabled={page === 0}
                onClick={() => setPage(p => p - 1)}
                className="px-3 py-1 text-xs rounded-md bg-gray-100 hover:bg-gray-200 disabled:opacity-40"
              >
                ← Prec.
              </button>
              <button
                disabled={page >= totalPages - 1}
                onClick={() => setPage(p => p + 1)}
                className="px-3 py-1 text-xs rounded-md bg-gray-100 hover:bg-gray-200 disabled:opacity-40"
              >
                Succ. →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// === Ranking Section ===
function RankingSection({ topBottom }: { topBottom: { top: any[]; bottom: any[] } }) {
  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100">
          <h3 className="text-sm font-semibold flex items-center gap-2 text-green-600">
            <ArrowUpRight className="w-4 h-4" />
            Top 5 Studenti
          </h3>
        </div>
        <div className="divide-y divide-gray-50">
          {topBottom.top.map((s, i) => (
            <div key={i} className="px-5 py-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                  i === 0 ? 'bg-yellow-100 text-yellow-700' : i === 1 ? 'bg-gray-100 text-gray-600' : 'bg-orange-50 text-orange-600'
                }`}>
                  {i + 1}
                </div>
                <div>
                  <p className="text-sm font-medium">{s.candidateNumber}</p>
                  <p className="text-[10px] text-muted-foreground">{s.answered} risposte • {s.flagged} segnalate</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold text-green-600">{s.score}/{s.maxScore}</p>
                <p className="text-[10px] text-muted-foreground">{s.percent}%</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100">
          <h3 className="text-sm font-semibold flex items-center gap-2 text-red-600">
            <ArrowDownRight className="w-4 h-4" />
            Bottom 5 Studenti
          </h3>
        </div>
        <div className="divide-y divide-gray-50">
          {topBottom.bottom.map((s, i) => (
            <div key={i} className="px-5 py-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold bg-red-50 text-red-600">
                  {i + 1}
                </div>
                <div>
                  <p className="text-sm font-medium">{s.candidateNumber}</p>
                  <p className="text-[10px] text-muted-foreground">{s.answered} risposte • {s.flagged} segnalate</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold text-red-600">{s.score}/{s.maxScore}</p>
                <p className="text-[10px] text-muted-foreground">{s.percent}%</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
