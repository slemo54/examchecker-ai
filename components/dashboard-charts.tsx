'use client';

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell } from 'recharts';

const COLORS = ['#60B5FF', '#FF9149', '#FF9898', '#80D8C3', '#A19AD3', '#FF90BB'];

export default function DashboardCharts({ examStats }: { examStats: any[] }) {
  const safeStats = examStats ?? [];
  if (safeStats.length === 0) return null;

  const scoreData = safeStats.map((s: any) => ({
    name: s?.templateName?.substring?.(0, 20) ?? 'N/A',
    media: Math.round(s?.avgScore ?? 0),
    studenti: s?.studentCount ?? 0,
  }));

  const statusData = [
    { name: 'Valutati', value: safeStats.reduce((sum: number, s: any) => sum + (s?.gradedCount ?? 0), 0) },
    { name: 'Da Rivedere', value: safeStats.reduce((sum: number, s: any) => sum + (s?.reviewCount ?? 0), 0) },
    { name: 'Errori', value: safeStats.reduce((sum: number, s: any) => sum + (s?.errorCount ?? 0), 0) },
  ].filter((d) => d.value > 0);

  return (
    <div className="grid md:grid-cols-2 gap-4">
      {scoreData.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm p-5">
          <h3 className="text-sm font-semibold mb-4">Punteggio Medio per Esame</h3>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scoreData} margin={{ top: 5, right: 10, left: 0, bottom: 20 }}>
                <XAxis dataKey="name" tickLine={false} tick={{ fontSize: 10 }} angle={-30} textAnchor="end" height={50} />
                <YAxis tickLine={false} tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ fontSize: 11 }} />
                <Bar dataKey="media" fill="#60B5FF" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
      {statusData.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm p-5">
          <h3 className="text-sm font-semibold mb-4">Stato Studenti</h3>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {statusData.map((_: any, idx: number) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-4 mt-2">
            {statusData.map((d: any, i: number) => (
              <div key={d.name} className="flex items-center gap-1.5 text-xs">
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[i] }} />
                {d.name}: {d.value}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
