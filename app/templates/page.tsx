'use client';

import { useState, useEffect } from 'react';
import { AppShell } from '@/components/app-shell';
import Link from 'next/link';
import { Plus, FileText, Pencil, Trash2, BookOpen, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTemplates = () => {
    setLoading(true);
    fetch('/api/templates')
      .then((r) => r.json())
      .then((d) => setTemplates(Array.isArray(d) ? d : []))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchTemplates(); }, []);

  const handleDelete = async (id: number) => {
    if (!confirm('Eliminare questo template?')) return;
    await fetch(`/api/templates/${id}`, { method: 'DELETE' });
    fetchTemplates();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Template Esami</h1>
            <p className="text-muted-foreground text-sm mt-1">Gestisci i modelli per i fogli d'esame</p>
          </div>
          <Link
            href="/templates/new"
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg font-medium text-sm hover:bg-primary/90 transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Nuovo Template
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />)}
          </div>
        ) : (templates?.length ?? 0) === 0 ? (
          <div className="text-center py-16">
            <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center mx-auto mb-4">
              <BookOpen className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="font-semibold text-lg">Nessun template</h3>
            <p className="text-muted-foreground text-sm mt-1">Crea il tuo primo template per iniziare</p>
          </div>
        ) : (
          <div className="space-y-3">
            {templates.map((t: any) => (
              <div key={t?.id} className="bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow p-5 group">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <FileText className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold">{t?.name ?? 'N/A'}</h3>
                      <p className="text-xs text-muted-foreground">
                        {t?.examCode ?? ''} • {t?.totalQuestions ?? 0} domande • {t?.optionsCount ?? 4} opzioni • {t?._count?.answerKeys ?? 0} risposte chiave
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground mr-2">
                      {t?._count?.scans ?? 0} scansioni
                    </span>
                    <Link
                      href={`/templates/${t?.id}`}
                      className="p-2 rounded-lg hover:bg-gray-100 transition text-gray-500 hover:text-primary"
                    >
                      <Pencil className="w-4 h-4" />
                    </Link>
                    <button
                      onClick={() => handleDelete(t?.id)}
                      className="p-2 rounded-lg hover:bg-red-50 transition text-gray-500 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <Link href={`/templates/${t?.id}`} className="p-2 rounded-lg hover:bg-gray-100 transition">
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
