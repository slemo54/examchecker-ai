'use client';

import { useState, useEffect } from 'react';
import { AppShell } from '@/components/app-shell';
import { StatusBadge } from '@/components/status-badge';
import Link from 'next/link';
import { ScanLine, Upload, Calendar, ChevronRight, Users } from 'lucide-react';

export default function ScansPage() {
  const [scans, setScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    const params = statusFilter ? `?status=${statusFilter}` : '';
    fetch(`/api/scans${params}`)
      .then((r) => r.json())
      .then((d) => setScans(Array.isArray(d) ? d : []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [statusFilter]);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Scansioni</h1>
            <p className="text-muted-foreground text-sm mt-1">Tutte le scansioni caricate e i loro risultati</p>
          </div>
          <Link
            href="/upload"
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg font-medium text-sm hover:bg-primary/90 transition shadow-sm"
          >
            <Upload className="w-4 h-4" />
            Nuova Scansione
          </Link>
        </div>

        <div className="flex gap-2">
          {['', 'uploaded', 'processing', 'completed', 'error'].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                statusFilter === s ? 'bg-primary text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
              }`}
            >
              {s === '' ? 'Tutti' : s === 'uploaded' ? 'Caricati' : s === 'processing' ? 'In Corso' : s === 'completed' ? 'Completati' : 'Errori'}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />)}
          </div>
        ) : (scans?.length ?? 0) === 0 ? (
          <div className="text-center py-16">
            <ScanLine className="w-12 h-12 mx-auto text-gray-400 mb-3" />
            <h3 className="font-semibold text-lg">Nessuna scansione</h3>
            <p className="text-muted-foreground text-sm mt-1">Carica il tuo primo esame per iniziare</p>
          </div>
        ) : (
          <div className="space-y-3">
            {scans.map((scan: any) => (
              <Link
                key={scan?.id}
                href={`/scans/${scan?.id}`}
                className="flex items-center justify-between bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow p-5 group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                    <ScanLine className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{scan?.fileName ?? 'N/A'}</h3>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                      <span>{scan?.template?.name ?? ''}</span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {scan?._count?.students ?? 0} studenti
                      </span>
                      <span>{scan?.totalPages ?? 0} pagine</span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {scan?.uploadedAt ? new Date(scan.uploadedAt).toLocaleDateString('it-IT') : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={scan?.status ?? 'uploaded'} />
                  <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-primary transition" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
