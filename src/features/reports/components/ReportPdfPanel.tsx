import { Download, Eye, FileText, Loader2, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Button, Card } from '@/components/ui';
import { errorMessage, httpStatus, useReportDocument, useRequestReportDocument } from '../hooks';
import { formatDateTime } from '../model/format';
import { pdfPanelState } from '../model/pdfPanel';
import { reportRunsService } from '../services/reportsService';
import { PdfViewer } from './PdfViewer';

function saveFile(bytes: ArrayBuffer, fileName: string) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/** PDF del run congelado: estado, visor, descarga y reintento (spec report-pdf-web). */
export function ReportPdfPanel({ runId }: { runId: string }) {
  const documentQuery = useReportDocument(runId, true);
  const request = useRequestReportDocument(runId);
  const [pdf, setPdf] = useState<{ bytes: ArrayBuffer; fileName: string } | null>(null);
  const [viewing, setViewing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const state = pdfPanelState({ httpStatus: httpStatus(documentQuery.error), document: documentQuery.data });
  if (state === 'hidden' || documentQuery.isLoading) return null;

  const loadPdf = async () => {
    if (pdf) return pdf;
    setLoading(true);
    setLoadError(null);
    try {
      const result = await reportRunsService.getPdf(runId);
      setPdf(result);
      return result;
    } catch {
      setLoadError('No se pudo descargar el PDF.');
      return null;
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <FileText className="h-4 w-4 text-brand" aria-hidden="true" />
          <span className="font-semibold text-text">PDF del reporte</span>
          {state === 'rendered' && documentQuery.data?.renderedAt ? (
            <span className="text-text-muted">Generado {formatDateTime(documentQuery.data.renderedAt)}</span>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {state === 'rendered' ? (
            <>
              <Button variant="secondary" disabled={loading} onClick={async () => { if (await loadPdf()) setViewing((v) => !v); }}>
                <Eye className="h-4 w-4" aria-hidden="true" /> {viewing ? 'Ocultar PDF' : 'Ver PDF'}
              </Button>
              <Button disabled={loading} onClick={async () => { const result = await loadPdf(); if (result) saveFile(result.bytes, result.fileName); }}>
                <Download className="h-4 w-4" aria-hidden="true" /> Descargar PDF
              </Button>
            </>
          ) : null}
          {state === 'failed' || state === 'none' || state === 'unknown' ? (
            <Button variant="secondary" disabled={request.isPending} onClick={() => request.mutate()}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> {state === 'failed' ? 'Reintentar' : 'Generar PDF'}
            </Button>
          ) : null}
        </div>
      </div>

      {state === 'pending' ? (
        <p className="flex items-center gap-2 text-sm text-text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" /> Generando PDF...
        </p>
      ) : null}
      {state === 'failed' ? (
        <p className="text-sm text-status-critical-fg">{documentQuery.data?.lastError ?? 'No se pudo generar el PDF.'}</p>
      ) : null}
      {request.isError ? <p className="text-sm text-status-critical-fg">{errorMessage(request.error) ?? 'No se pudo pedir el PDF.'}</p> : null}
      {loadError ? <p className="text-sm text-status-critical-fg">{loadError}</p> : null}
      {viewing && pdf ? <PdfViewer bytes={pdf.bytes} /> : null}
    </Card>
  );
}
