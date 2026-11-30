/** Estado del PDF segun GET /runs/{id}/document. */
export type ReportDocumentStatus = 'PENDING' | 'RENDERED' | 'FAILED';

export type ReportDocument = {
  status: ReportDocumentStatus;
  requestedAt: string;
  renderedAt: string | null;
  renderMs: number | null;
  sizeBytes: number | null;
  sha256: string | null;
  attempts: number;
  lastError: string | null;
};

/**
 * hidden: el PDF no esta activado en el entorno (503); none: nunca se pidio (404);
 * pending, rendered, failed: el estado del ultimo documento; unknown: error de red u otro.
 */
export type PdfPanelState = 'hidden' | 'none' | 'pending' | 'rendered' | 'failed' | 'unknown';

export function pdfPanelState(input: { httpStatus?: number | null; document?: ReportDocument | null }): PdfPanelState {
  if (input.document) {
    switch (input.document.status) {
      case 'PENDING':
        return 'pending';
      case 'RENDERED':
        return 'rendered';
      case 'FAILED':
        return 'failed';
    }
  }
  if (input.httpStatus === 503) return 'hidden';
  if (input.httpStatus === 404) return 'none';
  return 'unknown';
}

/** Nombre de archivo de Content-Disposition, o uno por defecto. */
export function fileNameFromDisposition(header: string | null | undefined, fallback: string): string {
  const match = header?.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
  return match ? decodeURIComponent(match[1]) : fallback;
}
