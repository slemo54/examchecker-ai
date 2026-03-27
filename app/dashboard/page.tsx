'use client';

import { useState, useEffect } from 'react';
import { AppShell } from '@/components/app-shell';
import { StatusBadge } from '@/components/status-badge';
import {
  BarChart3, Users, FileCheck2, AlertTriangle, TrendingUp, Download, ScanLine
} from 'lucide-react';
import dynamic from 'next/dynamic';

const DashboardCharts = dynamic(
  () => import('@/components/dashboard-charts').catch(() => {
    return { default: () => <div className="text-center text-muted-foreground py-8">Impossibile caricare i grafici. Ricarica la pagina.</div> };
  }),
  { ssr: false, loading: () => <div className="flex justify-center py-8"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div> }
);

interface DashboardData {
  totalScans: number;
  totalStudents: number;
  totalTemplates: number;
  needsReview: number;
  recentScans: any[];
  examStats: any[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const stats = [
    { label: 'Scansioni', value: data?.totalScans ?? 0, icon: ScanLine, color: 'bg-blue-50 text-blue-600' },
    { label: 'Studenti', value: data?.totalStudents ?? 0, icon: Users, color: 'bg-teal-50 text-teal-600' },
    { label: 'Template', value: data?.totalTemplates ?? 0, icon: FileCheck2, color: 'bg-purple-50 text-purple-600' },
    { label: 'Da Rivedere', value: data?.needsReview ?? 0, icon: AlertTriangle, color: 'bg-amber-50 text-amber-600' },
  ];

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-1">Panoramica generale del sistema di correzione esami</p>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 rounded-xl bg-gray-100 animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {stats.map((s) => (
                <div key={s.label} className="bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${s.color}`}>
                      <s.icon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{s.value}</p>
                      <p className="text-xs text-muted-foreground">{s.label}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {(data?.examStats?.length ?? 0) > 0 && (
              <DashboardCharts examStats={data?.examStats ?? []} />
            )}

            <div className="bg-white rounded-xl shadow-sm">
              <div className="px-5 py-4 border-b border-gray-100">
                <h3 className="font-semibold flex items-center gap-2">
                  <ScanLine className="w-4 h-4" />
                  Scansioni Recenti
                </h3>
              </div>
              <div className="divide-y divide-gray-50">
                {(data?.recentScans?.length ?? 0) === 0 ? (
                  <p className="p-5 text-sm text-muted-foreground text-center">Nessuna scansione ancora</p>
                ) : (
                  data?.recentScans?.map((scan: any) => (
                    <a
                      key={scan?.id}
                      href={`/scans/${scan?.id}`}
                      className="flex items-center justify-between px-5 py-3 hover:bg-gray-50 transition-colors"
                    >
                      <div>
                        <p className="text-sm font-medium">{scan?.fileName ?? 'N/A'}</p>
                        <p className="text-xs text-muted-foreground">
                          {scan?.templateName ?? 'N/A'} • {scan?.totalPages ?? 0} pagine
                        </p>
                      </div>
                      <StatusBadge status={scan?.status ?? 'uploaded'} />
                    </a>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
