'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { Upload, FileUp, X, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function UploadPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedTemplate = searchParams?.get('templateId');
  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState(preselectedTemplate ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch('/api/templates')
      .then((r) => r.json())
      .then((d) => setTemplates(Array.isArray(d) ? d : []))
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (preselectedTemplate) setSelectedTemplate(preselectedTemplate);
  }, [preselectedTemplate]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile) validateAndSetFile(droppedFile);
  };

  const validateAndSetFile = (f: File) => {
    setError('');
    const validTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/tiff'];
    if (!validTypes.includes(f.type)) {
      setError('Formato non supportato. Usa PDF, JPEG, PNG o TIFF.');
      return;
    }
    if (f.size > 100 * 1024 * 1024) {
      setError('File troppo grande. Massimo 100MB.');
      return;
    }
    setFile(f);
  };

  const handleUpload = async () => {
    if (!file || !selectedTemplate) return;
    setUploading(true);
    setError('');
    setProgress(10);

    try {
      // 1. Get presigned URL
      const presignedRes = await fetch('/api/upload/presigned', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name, contentType: file.type, isPublic: false }),
      });
      const { uploadUrl, cloud_storage_path } = await presignedRes.json();
      if (!uploadUrl) throw new Error('Failed to get upload URL');
      setProgress(25);

      // 2. Upload to S3
      const headers: Record<string, string> = { 'Content-Type': file.type };
      const urlObj = new URL(uploadUrl);
      const signedHeaders = urlObj.searchParams.get('X-Amz-SignedHeaders') ?? '';
      if (signedHeaders.includes('content-disposition')) {
        headers['Content-Disposition'] = 'attachment';
      }
      const uploadRes = await fetch(uploadUrl, { method: 'PUT', headers, body: file });
      if (!uploadRes.ok) throw new Error('Upload to storage failed');
      setProgress(50);

      // 3. Create scan record
      const scanRes = await fetch('/api/scans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: selectedTemplate,
          fileName: file.name,
          cloudStoragePath: cloud_storage_path,
          isPublic: false,
        }),
      });
      const scan = await scanRes.json();
      if (!scanRes.ok) throw new Error(scan?.error ?? 'Failed to create scan');
      setProgress(60);

      // 4. Trigger processing
      setProgress(70);
      const processRes = await fetch(`/api/scans/${scan.id}/process`, { method: 'POST' });
      const processData = await processRes.json();
      setProgress(100);

      if (!processRes.ok) {
        // Processing might have partial results
        console.warn('Processing issue:', processData);
      }

      // Navigate to results
      router.push(`/scans/${scan.id}`);
    } catch (err: any) {
      setError(err?.message ?? 'Errore durante il caricamento');
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="text-2xl font-bold">Carica Esami</h1>
          <p className="text-muted-foreground text-sm mt-1">Carica un PDF multi-pagina o un'immagine per la correzione automatica</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6 space-y-5">
          {/* Template selection */}
          <div>
            <label className="block text-sm font-medium mb-1.5">Template Esame *</label>
            <select
              value={selectedTemplate}
              onChange={(e) => setSelectedTemplate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-gray-200 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
            >
              <option value="">Seleziona un template...</option>
              {templates.map((t: any) => (
                <option key={t?.id} value={t?.id}>
                  {t?.name} ({t?.examCode})
                </option>
              ))}
            </select>
          </div>

          {/* Drop zone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current?.click()}
            className={cn(
              'border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all',
              dragOver ? 'border-primary bg-primary/5' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50',
              file && 'border-green-300 bg-green-50'
            )}
          >
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              accept=".pdf,.jpg,.jpeg,.png,.tiff,.tif"
              onChange={(e) => {
                const f = e.target?.files?.[0];
                if (f) validateAndSetFile(f);
              }}
            />
            {file ? (
              <div className="flex items-center justify-center gap-3">
                <CheckCircle2 className="w-8 h-8 text-green-500" />
                <div className="text-left">
                  <p className="font-medium">{file.name}</p>
                  <p className="text-sm text-muted-foreground">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); setFile(null); }}
                  className="p-1 rounded-full hover:bg-gray-200 ml-2"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <FileUp className="w-10 h-10 mx-auto text-gray-400 mb-3" />
                <p className="font-medium">Trascina qui il file o clicca per selezionare</p>
                <p className="text-sm text-muted-foreground mt-1">PDF, JPEG, PNG, TIFF • Max 100MB</p>
              </>
            )}
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 text-red-700 text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {uploading && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Elaborazione in corso...</span>
                <span className="font-medium">{progress}%</span>
              </div>
              <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {progress < 50 ? 'Caricamento file...' : progress < 70 ? 'Creazione scansione...' : 'Analisi OMR + AI in corso...'}
              </p>
            </div>
          )}

          <button
            onClick={handleUpload}
            disabled={!file || !selectedTemplate || uploading}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm"
          >
            {uploading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Upload className="w-5 h-5" />
            )}
            {uploading ? 'Elaborazione...' : 'Carica e Analizza'}
          </button>
        </div>
      </div>
    </AppShell>
  );
}
