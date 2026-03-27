'use client';

import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell,
  LineChart, Line
} from 'recharts';

const COLORS = ['#60B5FF', '#FF9149', '#FF9898', '#80D8C3', '#A19AD3', '#FF6363'];

export default function ScanCharts({ stats }: { stats: any }) {
  const distribution = stats?.scoreDistribution ?? {};
  const distData = Object.entries(distribution).map(([range, count]) => ({
    range,
    count: count as number,
  }));

  const perQuestion = stats?.perQuestionStats ?? [];
  const qData = perQuestion.map((q: any) => ({
    q: `D${q?.questionNumber}`,
    corrette: Math.round((q?.correctRate ?? 0) * 100),
    errate: Math.round((q?.wrongRate ?? 0) * 100),
  }));

  // Find hardest questions
  const hardest = [...perQuestion]
    .sort((a: any, b: any) => (a?.correctRate ?? 0) - (b?.correctRate ?? 0))
    .slice(0, 10)
    .map((q: any) => ({
      q: `D${q?.questionNumber}`,
      corrette: Math.round((q?.correctRate ?? 0) * 100),
    }));

  return (
    <div className="grid md:grid-cols-2 gap-4">
      {distData.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm p-5">
          <h3 className="text-sm font-semibold mb-4">Distribuzione Punteggi (%)</h3>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <XAxis dataKey="range" tickLine={false} tick={{ fontSize: 10 }} />
                <YAxis tickLine={false} tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ fontSize: 11 }} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {distData.map((_: any, idx: number) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {hardest.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm p-5">
          <h3 className="text-sm font-semibold mb-4">Domande Pi\u00f9 Difficili</h3>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hardest} layout="vertical" margin={{ top: 5, right: 10, left: 30, bottom: 5 }}>
                <XAxis type="number" tickLine={false} tick={{ fontSize: 10 }} domain={[0, 100]} />
                <YAxis type="category" dataKey="q" tickLine={false} tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ fontSize: 11 }} />
                <Bar dataKey="corrette" fill="#FF6363" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {qData.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm p-5 md:col-span-2">
          <h3 className="text-sm font-semibold mb-4">Tasso di Correttezza per Domanda (%)</h3>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={qData} margin={{ top: 5, right: 10, left: 0, bottom: 20 }}>
                <XAxis
                  dataKey="q"
                  tickLine={false}
                  tick={{ fontSize: 8 }}
                  interval="preserveStartEnd"
                  angle={-45}
                  textAnchor="end"
                  height={40}
                />
                <YAxis tickLine={false} tick={{ fontSize: 10 }} domain={[0, 100]} />
                <Tooltip contentStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="corrette" stroke="#60B5FF" strokeWidth={1.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
