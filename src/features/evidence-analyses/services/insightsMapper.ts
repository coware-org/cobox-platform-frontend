import type { EvidenceAnalysis, EvidenceAnalysisFilters } from '../types/index.ts';
import type { AnalysisInsights, InsightFinding, InsightSeverity, InsightsRequest } from '../types/insights.ts';

/** Mismo tope que valida report-service. */
export const MAX_INSIGHT_ROWS = 300;

const severities: InsightSeverity[] = ['INFO', 'WARNING', 'CRITICAL'];

const cut = (value: string | null | undefined, max: number): string | null => {
  if (value == null) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  return trimmed.length <= max ? trimmed : trimmed.slice(0, max);
};

const finite = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

const isoOrNull = (value: string | null | undefined): string | null => {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
};

const timeOf = (value: string | null | undefined): number => {
  const time = value ? Date.parse(value) : Number.NaN;
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
};

/**
 * Las `limit` filas más recientes, sin mutar la lista. El orden es estable en empates y las fechas
 * ausentes o inválidas van al final (criterio tomado de la implementación que había en `main`).
 */
export function mostRecent<T extends { createdAt?: string | null }>(rows: T[], limit: number): T[] {
  return rows
    .map((row, index) => ({ row, index, time: timeOf(row.createdAt) }))
    .sort((a, b) => (b.time === a.time ? a.index - b.index : b.time > a.time ? 1 : -1))
    .slice(0, limit)
    .map(({ row }) => row);
}

/**
 * Convierte las filas visibles del historial en la peticion de conclusiones. Solo envia lo que sirve
 * para concluir: ni la clave del objeto, ni la URL de la foto, ni el texto OCR.
 */
export function toInsightsRequest(analyses: EvidenceAnalysis[], filters: EvidenceAnalysisFilters = {}): InsightsRequest {
  const rows = mostRecent(analyses, MAX_INSIGHT_ROWS).map((analysis) => {
    const reasonCodes = analysis.dimensional
      ? [...analysis.dimensional.reasonCodes.known, ...analysis.dimensional.reasonCodes.unknown]
      : [];
    return {
      status: cut(analysis.status, 40),
      evidenceType: cut(analysis.evidenceType, 60),
      driverId: finite(analysis.driverId),
      driverName: cut(analysis.driverName, 200),
      routeId: finite(analysis.routeId),
      routeTitle: cut(analysis.routeTitle, 200),
      vehiclePlate: cut(analysis.vehiclePlate, 40),
      confidence: finite(analysis.confidence),
      // report-service calcula fraudRate solo con fraudRisk y excluye NOT_EVALUATED (R3.4).
      fraudRisk: cut(analysis.fraudRisk ?? null, 20),
      verdict: cut(analysis.dimensional?.verdict ?? null, 40),
      recommendation: cut(analysis.dimensional?.recommendation ?? null, 40),
      reasonCodes: reasonCodes.map((code) => cut(code, 80)).filter((code): code is string => Boolean(code)).slice(0, 20),
      labels: (analysis.detectedLabels ?? []).map((label) => cut(label, 120)).filter((label): label is string => Boolean(label)).slice(0, 30),
      createdAt: isoOrNull(analysis.createdAt),
    };
  });

  const activeFilters: Record<string, string> = {};
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && String(value) !== '') activeFilters[key] = String(value);
  }
  return { analyses: rows, filters: activeFilters };
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** Lectura defensiva de la respuesta: un campo raro no debe tumbar el panel. */
export function parseInsightsResponse(data: unknown): AnalysisInsights {
  const root = asRecord(data);
  const metrics = asRecord(root.metrics);
  const scope = asRecord(root.scope);
  const findings: InsightFinding[] = (Array.isArray(root.findings) ? root.findings : [])
    .map(asRecord)
    .map((finding) => ({
      title: text(finding.title),
      detail: text(finding.detail),
      severity: severities.includes(finding.severity as InsightSeverity) ? (finding.severity as InsightSeverity) : 'INFO',
    }))
    .filter((finding) => finding.title && finding.detail);
  const summary = text(root.summary);
  if (!summary) throw new Error('La respuesta de conclusiones no trae resumen.');
  return {
    summary,
    findings,
    recommendations: (Array.isArray(root.recommendations) ? root.recommendations : []).map(text).filter(Boolean),
    source: root.source === 'AI' ? 'AI' : 'RULES',
    model: text(root.model) || 'rules',
    generatedAt: typeof root.generatedAt === 'string' ? root.generatedAt : null,
    analysesCount: finite(scope.analyses) ?? 0,
    incidentsCount: finite(scope.incidents) ?? 0,
    attentionRate: finite(metrics.attentionRate),
    fraudRate: finite(metrics.fraudRate),
    averageConfidence: finite(metrics.averageConfidence),
  };
}

const severityOrder: Record<InsightSeverity, number> = { CRITICAL: 0, WARNING: 1, INFO: 2 };

export const sortFindings = (findings: InsightFinding[]): InsightFinding[] =>
  [...findings].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

export const formatRate = (rate: number | null): string =>
  rate == null ? '-' : `${(rate * 100).toLocaleString('es-PE', { maximumFractionDigits: 1 })}%`;
