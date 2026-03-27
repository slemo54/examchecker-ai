'use client';

import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell,
  LineChart, Line, ScatterChart, Scatter, CartesianGrid,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  ComposedChart, Area
} from 'recharts';

const COLORS = ['#3b82f6', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444', '#6366f1', '#14b8a6', '#f97316'];

interface Props {
  section: string;
  scoreDistribution?: { range: string; count: number }[];
  percentileData?: { score: number; percentile: number }[];
  crossExamComparison?: any[];
  itemAnalysis?: any[];
}

export default function AnalyticsCharts({
  section,
  scoreDistribution = [],
  percentileData = [],
  crossExamComparison = [],
  itemAnalysis = [],
}: Props) {
  if (section !== 'overview') return null;

  // Prepare difficulty vs discrimination scatter data
  const scatterData = itemAnalysis.map(item => ({
    x: item.difficulty,
    y: item.discrimination,
    q: `D${item.questionNumber}`,
    pb: item.pointBiserial,
  }));

  // Difficulty distribution for radar
  const diffBuckets = [
    { label: 'Molto facile (>0.9)', count: itemAnalysis.filter(i => i.difficulty > 0.9).length },
    { label: 'Facile (0.7-0.9)', count: itemAnalysis.filter(i => i.difficulty > 0.7 && i.difficulty <= 0.9).length },
    { label: 'Media (0.5-0.7)', count: itemAnalysis.filter(i => i.difficulty > 0.5 && i.difficulty <= 0.7).length },
    { label: 'Difficile (0.3-0.5)', count: itemAnalysis.filter(i => i.difficulty > 0.3 && i.difficulty <= 0.5).length },
    { label: 'Molto diff. (<0.3)', count: itemAnalysis.filter(i => i.difficulty <= 0.3).length },
  ];

  return (
    <div className="space-y-4">
      <div className="grid md:grid-cols-2 gap-4">
        {/* Score Distribution */}
        {scoreDistribution.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm p-5">
            <h3 className="text-sm font-semibold mb-1">Distribuzione Punteggi</h3>
            <p className="text-[10px] text-muted-foreground mb-3">Istogramma delle fasce di punteggio</p>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scoreDistribution} margin={{ top: 5, right: 10, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="range" tickLine={false} tick={{ fontSize: 9 }} angle={-30} textAnchor="end" height={45} />
                  <YAxis tickLine={false} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                  <Bar dataKey="count" name="Studenti" radius={[4, 4, 0, 0]}>
                    {scoreDistribution.map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Percentile Curve */}
        {percentileData.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm p-5">
            <h3 className="text-sm font-semibold mb-1">Curva Percentile</h3>
            <p className="text-[10px] text-muted-foreground mb-3">Relazione punteggio-percentile</p>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={percentileData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="percentile" tickLine={false} tick={{ fontSize: 10 }} label={{ value: 'Percentile', position: 'insideBottom', offset: -2, fontSize: 10 }} />
                  <YAxis tickLine={false} tick={{ fontSize: 10 }} label={{ value: 'Punteggio', angle: -90, position: 'insideLeft', fontSize: 10 }} />
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                  <Area type="monotone" dataKey="score" stroke="#3b82f6" fill="#3b82f620" strokeWidth={2} name="Punteggio" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Difficulty vs Discrimination Scatter */}
        {scatterData.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm p-5">
            <h3 className="text-sm font-semibold mb-1">Difficolt\u00e0 vs Discriminazione</h3>
            <p className="text-[10px] text-muted-foreground mb-3">Ogni punto = una domanda. Ideale: P~0.5, D&gt;0.3</p>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis
                    dataKey="x" type="number" name="Difficolt\u00e0"
                    domain={[0, 1]} tickLine={false} tick={{ fontSize: 10 }}
                    label={{ value: 'Difficolt\u00e0 (P)', position: 'insideBottom', offset: -2, fontSize: 10 }}
                  />
                  <YAxis
                    dataKey="y" type="number" name="Discriminazione"
                    domain={[-0.5, 1]} tickLine={false} tick={{ fontSize: 10 }}
                    label={{ value: 'Discriminaz.', angle: -90, position: 'insideLeft', fontSize: 10 }}
                  />
                  <Tooltip
                    contentStyle={{ fontSize: 11, borderRadius: 8 }}
                    formatter={(value: any, name: string) => [typeof value === 'number' ? value.toFixed(3) : value, name]}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.q ?? ''}
                  />
                  <Scatter data={scatterData} fill="#8b5cf6" fillOpacity={0.7} r={4} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Difficulty Radar */}
        {diffBuckets.some(b => b.count > 0) && (
          <div className="bg-white rounded-xl shadow-sm p-5">
            <h3 className="text-sm font-semibold mb-1">Distribuzione Difficolt\u00e0</h3>
            <p className="text-[10px] text-muted-foreground mb-3">Classificazione delle domande per livello</p>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={diffBuckets} cx="50%" cy="50%" outerRadius="70%">
                  <PolarGrid stroke="#e5e7eb" />
                  <PolarAngleAxis dataKey="label" tick={{ fontSize: 8 }} />
                  <PolarRadiusAxis tick={{ fontSize: 9 }} />
                  <Radar name="Domande" dataKey="count" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.3} />
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Cross-Exam Comparison */}
      {crossExamComparison.length > 1 && (
        <div className="bg-white rounded-xl shadow-sm p-5">
          <h3 className="text-sm font-semibold mb-1">Confronto tra Esami</h3>
          <p className="text-[10px] text-muted-foreground mb-3">Media, mediana e deviazione standard per esame</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground border-b border-gray-100">
                  <th className="px-3 py-2 text-left">Esame</th>
                  <th className="px-3 py-2 text-center">Studenti</th>
                  <th className="px-3 py-2 text-center">Media</th>
                  <th className="px-3 py-2 text-center">Mediana</th>
                  <th className="px-3 py-2 text-center">Dev. Std</th>
                  <th className="px-3 py-2 text-center">Min</th>
                  <th className="px-3 py-2 text-center">Max</th>
                  <th className="px-3 py-2 text-center">% Superamento</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {crossExamComparison.map(exam => (
                  <tr key={exam.templateId} className="hover:bg-gray-50">
                    <td className="px-3 py-2 font-medium">{exam.name}</td>
                    <td className="px-3 py-2 text-center">{exam.count}</td>
                    <td className="px-3 py-2 text-center font-medium">{exam.avgScore} <span className="text-[10px] text-muted-foreground">({exam.avgPercent}%)</span></td>
                    <td className="px-3 py-2 text-center">{exam.medianScore}</td>
                    <td className="px-3 py-2 text-center">{exam.stdDev}</td>
                    <td className="px-3 py-2 text-center">{exam.minScore}</td>
                    <td className="px-3 py-2 text-center">{exam.maxScore}</td>
                    <td className="px-3 py-2 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                        exam.passRate >= 70 ? 'bg-green-100 text-green-700' :
                        exam.passRate >= 50 ? 'bg-amber-100 text-amber-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        {exam.passRate}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
