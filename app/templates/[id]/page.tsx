'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { AnswerKeyGrid } from '@/components/answer-key-grid';
import { ArrowLeft, Save, Upload, KeyRound, Settings, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export default function TemplateDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id;
  const [template, setTemplate] = useState<any>(null);
  const [answerKey, setAnswerKey] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'settings' | 'answers'>('answers');
  const [success, setSuccess] = useState('');
  const [editForm, setEditForm] = useState<any>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, aRes] = await Promise.all([
        fetch(`/api/templates/${id}`),
        fetch(`/api/templates/${id}/answer-key`),
      ]);
      const tData = await tRes.json();
      const aData = await aRes.json();
      setTemplate(tData);
      setAnswerKey(aData?.answers ?? {});
      setEditForm({
        name: tData?.name ?? '',
        totalQuestions: tData?.totalQuestions ?? 100,
        optionsCount: tData?.optionsCount ?? 4,
        optionLabels: tData?.optionLabels ?? 'A,B,C,D',
        pagesCount: tData?.pagesCount ?? 2,
        questionsPerPage: tData?.questionsPerPage ? JSON.parse(tData.questionsPerPage)?.join(',') : '',
        layoutDescription: tData?.layoutDescription ?? '',
        candidateNumberType: tData?.candidateNumberType ?? 'handwritten',
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const saveAnswerKey = async () => {
    setSaving(true);
    try {
      await fetch(`/api/templates/${id}/answer-key`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: answerKey }),
      });
      setSuccess('Risposte salvate!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      const qpp = editForm?.questionsPerPage?.split(',')?.map((s: string) => parseInt(s?.trim()))?.filter((n: number) => !isNaN(n));
      await fetch(`/api/templates/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...editForm,
          questionsPerPage: qpp?.length > 0 ? JSON.stringify(qpp) : null,
        }),
      });
      setSuccess('Impostazioni salvate!');
      setTimeout(() => setSuccess(''), 3000);
      fetchData();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleAnswerChange = (qNum: number, option: string) => {
    setAnswerKey((prev) => {
      const next = { ...(prev ?? {}) };
      if (!option) delete next[String(qNum)];
      else next[String(qNum)] = option;
      return next;
    });
  };

  if (loading) {
    return <AppShell><div className="h-64 bg-gray-100 rounded-xl animate-pulse" /></AppShell>;
  }

  const optionLabels = template?.optionLabels?.split(',')?.map((s: string) => s?.trim()) ?? ['A', 'B', 'C', 'D'];

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/templates" className="p-2 rounded-lg hover:bg-gray-100 transition">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold">{template?.name ?? 'Template'}</h1>
              <p className="text-muted-foreground text-sm">{template?.examCode ?? ''}</p>
            </div>
          </div>
          <Link
            href={`/upload?templateId=${id}`}
            className="flex items-center gap-2 px-4 py-2.5 bg-teal-600 text-white rounded-lg font-medium text-sm hover:bg-teal-700 transition shadow-sm"
          >
            <Upload className="w-4 h-4" />
            Carica Esami
          </Link>
        </div>

        {success && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 text-green-700 text-sm">
            <CheckCircle2 className="w-4 h-4" />
            {success}
          </div>
        )}

        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('answers')}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition',
              activeTab === 'answers' ? 'bg-primary text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
            )}
          >
            <KeyRound className="w-4 h-4" />
            Risposte Corrette
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition',
              activeTab === 'settings' ? 'bg-primary text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
            )}
          >
            <Settings className="w-4 h-4" />
            Impostazioni
          </button>
        </div>

        {activeTab === 'answers' ? (
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">Chiave Risposte</h2>
              <button
                onClick={saveAnswerKey}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Salvataggio...' : 'Salva Risposte'}
              </button>
            </div>
            <AnswerKeyGrid
              totalQuestions={template?.totalQuestions ?? 100}
              optionLabels={optionLabels}
              answers={answerKey}
              onChange={handleAnswerChange}
            />
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm p-6 space-y-4 max-w-2xl">
            <h2 className="font-semibold">Impostazioni Template</h2>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1.5">Nome</label>
                <input
                  type="text"
                  value={editForm?.name ?? ''}
                  onChange={(e) => setEditForm({ ...(editForm ?? {}), name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Domande</label>
                <input
                  type="number"
                  value={editForm?.totalQuestions ?? 100}
                  onChange={(e) => setEditForm({ ...(editForm ?? {}), totalQuestions: parseInt(e.target.value) || 100 })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Descrizione Layout</label>
              <textarea
                value={editForm?.layoutDescription ?? ''}
                onChange={(e) => setEditForm({ ...(editForm ?? {}), layoutDescription: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none focus:ring-2 focus:ring-primary/30 min-h-[100px]"
                placeholder="Descrivi il layout del foglio..."
              />
            </div>
            <button
              onClick={saveSettings}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Salvataggio...' : 'Salva Impostazioni'}
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
