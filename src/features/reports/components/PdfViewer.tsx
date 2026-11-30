import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { Button } from '@/components/ui';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2;

/** Visor PDF.js: igual en todos los navegadores, a diferencia del visor nativo en un iframe. */
export function PdfViewer({ bytes }: { bytes: ArrayBuffer }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: { destroy: () => Promise<void> } | null = null;
    void (async () => {
      try {
        // Carga diferida: PDF.js solo se descarga si alguien abre un PDF.
        const pdfjs = await import('pdfjs-dist');
        const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        // PDF.js transfiere el buffer al worker: se le pasa una copia para poder reabrirlo.
        const task = pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)) });
        loadingTask = task;
        const loaded = await task.promise;
        if (!cancelled) {
          setPdf(loaded);
          setPage(1);
        }
      } catch {
        if (!cancelled) setError('No se pudo abrir el PDF.');
      }
    })();
    return () => {
      cancelled = true;
      void loadingTask?.destroy();
    };
  }, [bytes]);

  useEffect(() => {
    if (!pdf || !canvasRef.current) return;
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    void (async () => {
      const current = await pdf.getPage(page);
      if (cancelled || !canvasRef.current) return;
      const ratio = window.devicePixelRatio || 1;
      const viewport = current.getViewport({ scale: zoom * 1.4 });
      const canvas = canvasRef.current;
      canvas.width = Math.floor(viewport.width * ratio);
      canvas.height = Math.floor(viewport.height * ratio);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;
      task = current.render({
        canvas,
        viewport,
        transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0],
      });
      await task.promise.catch(() => undefined);
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdf, page, zoom]);

  if (error) return <p className="text-sm text-status-critical-fg">{error}</p>;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
        <Button variant="secondary" className="h-8 px-2" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Página anterior">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span>Página {page} de {pdf?.numPages ?? '-'}</span>
        <Button variant="secondary" className="h-8 px-2" disabled={!pdf || page >= pdf.numPages} onClick={() => setPage((p) => p + 1)} aria-label="Página siguiente">
          <ChevronRight className="h-4 w-4" />
        </Button>
        <span className="mx-2 h-5 w-px bg-border" />
        <Button variant="secondary" className="h-8 px-2" disabled={zoom <= MIN_ZOOM} onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - 0.25))} aria-label="Alejar">
          <ZoomOut className="h-4 w-4" />
        </Button>
        <span>{Math.round(zoom * 100)} %</span>
        <Button variant="secondary" className="h-8 px-2" disabled={zoom >= MAX_ZOOM} onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 0.25))} aria-label="Acercar">
          <ZoomIn className="h-4 w-4" />
        </Button>
      </div>
      <div className="overflow-auto rounded-lg border border-border bg-surface-muted p-4">
        <canvas ref={canvasRef} className="mx-auto block bg-surface shadow" aria-label="Página del PDF" />
      </div>
    </div>
  );
}
