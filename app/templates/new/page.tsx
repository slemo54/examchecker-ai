'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { ArrowLeft, Save, FileText } from 'lucide-react';
import Link from 'next/link';

export default function NewTemplatePage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    examCode: '',
    totalQuestions: 100,
    optionsCount: 4,
    optionLabels: 'A,B,C,D',
    pagesCount: 2,
    questionsPerPage: '45,55',
    layoutDescription: '',
    candidateNumberType: 'handwritten',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const qpp = form.questionsPerPage?.split(',')?.map((s: string) => parseInt(s?.trim()))?.filter((n: number) => !isNaN(n));
      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          questionsPerPage: qpp?.length > 0 ? JSON.stringify(qpp) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? 'Errore');
      router.push(`/templates/${data?.id}`);
    } catch (err: any) {
      setError(err?.message ?? 'Errore nel salvataggio');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6 max-w-2xl">
        <div className="flex items-center gap-3">
          <Link href="/templates" className="p-2 rounded-lg hover:bg-gray-100 transition">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Nuovo Template</h1>
            <p className="text-muted-foreground text-sm">Configura un nuovo modello d'esame</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm p-6 space-y-5">
          {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">Nome Template *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                placeholder="Es. Vinitaly International Academy"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Codice Esame *</label>
              <input
                type="text"
                value={form.examCode}
                onChange={(e) => setForm({ ...form, examCode: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                placeholder="Es. VIA-2025-A"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">Domande</label>
              <input
                type="number"
                value={form.totalQuestions}
                onChange={(e) => setForm({ ...form, totalQuestions: parseInt(e.target.value) || 100 })}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                min={1}
                max={200}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Opzioni</label>
              <input
                type="number"
                value={form.optionsCount}
                onChange={(e) => {
                  const n = parseInt(e.target.value) || 4;
                  const labels = Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i)).join(',');
                  setForm({ ...form, optionsCount: n, optionLabels: labels });
                }}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                min={2}
                max={8}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Pagine</label>
              <input
                type="number"
                value={form.pagesCount}
                onChange={(e) => setForm({ ...form, pagesCount: parseInt(e.target.value) || 1 })}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                min={1}
                max={10}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Etichette</label>
              <input
                type="text"
                value={form.optionLabels}
                onChange={(e) => setForm({ ...form, optionLabels: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                placeholder="A,B,C,D"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">Domande per Pagina</label>
            <input
              type="text"
              value={form.questionsPerPage}
              onChange={(e) => setForm({ ...form, questionsPerPage: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
              placeholder="Es. 45,55 (separato da virgole)"
            />
            <p className="text-xs text-muted-foreground mt-1">Come sono distribuite le domande sulle pagine</p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">Tipo Numero Candidato</label>
            <select
              value={form.candidateNumberType}
              onChange={(e) => setForm({ ...form, candidateNumberType: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
            >
              <option value="handwritten">Scritto a mano</option>
              <option value="omr_bubbles">Bolle OMR</option>
              <option value="barcode">Barcode/QR</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">Descrizione Layout</label>
            <textarea
              value={form.layoutDescription}
              onChange={(e) => setForm({ ...form, layoutDescription: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none min-h-[100px]"
              placeholder="Descrivi il layout del foglio d'esame per migliorare il riconoscimento AI..."
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-lg font-medium text-sm hover:bg-primary/90 disabled:opacity-50 transition shadow-sm"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Salvataggio...' : 'Crea Template'}
            </button>
            <Link href="/templates" className="px-6 py-2.5 rounded-lg text-sm font-medium border border-gray-200 hover:bg-gray-50 transition">
              Annulla
            </Link>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
