import { degradedSections, numberField, operationalContext, record, resourceList, rowDegradedSections, textField, uniqueDegradedSections } from '../../../utils/smartvision.ts';
import type { DetectedLabel, EvidenceAlert, EvidenceAnalysis, EvidenceAnalysisDetailView, EvidenceAnalysesSummary } from '../types';

function textList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.trim() !== '') : [];
}

/** `labels: [{name, confidence}]` (V4). null si el recurso no las trae, para no confundir con "sin etiquetas". */
function detectedLabels(value: unknown): DetectedLabel[] | null {
  if (!Array.isArray(value)) return null;
  return value
    .map((item) => record(item))
    .filter((item) => typeof item.name === 'string' && item.name.trim() !== '')
    .map((item) => ({ name: item.name as string, confidence: numberField(item, 'confidence') }));
}
import { mergeDimensional, toDimensionalValidation } from './dimensional.ts';

export function toAiEvidenceAnalysisView(data: unknown): EvidenceAnalysisDetailView {
  const source = record(data);
  const labels = detectedLabels(source.labels);
  const labelNames = Array.isArray(source.detectedLabels)
    ? source.detectedLabels.filter((label): label is string => typeof label === 'string')
    : labels?.map((label) => label.name) ?? null;
  return {
    analysisId: textField(source, 'analysisId'),
    evidenceId: textField(source, 'clientEvidenceId', 'evidenceId'),
    evidenceUrl: textField(source, 'evidenceUrl'),
    thumbnailUrl: textField(source, 'thumbnailUrl'),
    objectKey: textField(source, 'objectKey'),
    evidenceType: textField(source, 'evidenceType'),
    status: textField(source, 'status'),
    provider: textField(source, 'provider'),
    ...operationalContext({}, source),
    confidence: numberField(source, 'confidenceScore', 'aiConfidence'),
    fraudScore: numberField(source, 'fraudScore'),
    summary: textField(source, 'validationSummary'),
    failureReason: textField(source, 'failureReason'),
    detectedLabels: labelNames,
    labels,
    ocrText: textField(source, 'ocrText'),
    locationSource: textField(source, 'locationSource'),
    ocrStatus: textField(source, 'ocrStatus'),
    fraudRisk: textField(source, 'fraudRisk'),
    visionServices: textList(source.visionServices),
    degradationReasons: textList(source.degradationReasons),
    failureCode: textField(source, 'failureCode'),
    attemptCount: numberField(source, 'attemptCount'),
    captureSource: textField(source, 'captureSource'),
    analysisData: source.analysisData == null ? null : record(source.analysisData),
    dimensional: toDimensionalValidation(source),
    createdAt: textField(source, 'createdAt'),
    processedAt: textField(source, 'completedAt', 'processedAt'),
  };
}

/** `alerts` de la fila del historial; las que no traen `alertId` se descartan. */
function evidenceAlerts(value: unknown): EvidenceAlert[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => record(item)).flatMap((alert) => {
    const alertId = textField(alert, 'alertId');
    if (!alertId) return [];
    const params = alert.messageParams;
    return [{
      alertId,
      type: textField(alert, 'type'),
      message: textField(alert, 'message'),
      messageCode: textField(alert, 'messageCode'),
      messageParams: params && typeof params === 'object' && !Array.isArray(params) ? { ...(params as Record<string, unknown>) } : {},
      severity: textField(alert, 'severity'),
      status: textField(alert, 'status'),
      createdAt: textField(alert, 'createdAt'),
      acknowledgedAt: textField(alert, 'acknowledgedAt'),
      acknowledgedBy: textField(alert, 'acknowledgedBy'),
      resolvedAt: textField(alert, 'resolvedAt'),
      resolvedBy: textField(alert, 'resolvedBy'),
      reopenedAt: textField(alert, 'reopenedAt'),
      reopenedBy: textField(alert, 'reopenedBy'),
      linkedIncidentId: textField(alert, 'linkedIncidentId'),
    }];
  });
}

export function toEvidenceAnalysis(data: unknown): EvidenceAnalysis {
  const outer = record(data);
  const source = outer.analysis == null ? outer : record(outer.analysis);
  const view = toAiEvidenceAnalysisView(source);
  if (!view.evidenceId) throw new Error('El análisis recibido no identifica su evidencia.');
  return {
    ...view,
    ...operationalContext(outer, source),
    clientEvidenceId: view.evidenceId,
    alerts: evidenceAlerts(outer.alerts),
    degradedSections: rowDegradedSections(outer),
  };
}

export function toEvidenceAnalysisView(record: EvidenceAnalysis): EvidenceAnalysisDetailView {
  return record;
}

export function mapEvidenceAnalyses(data: unknown): EvidenceAnalysesSummary {
  const analyses = resourceList(data, 'analyses').map(toEvidenceAnalysis);
  return {
    analyses,
    degradedSections: uniqueDegradedSections([...degradedSections(data), ...analyses.flatMap((analysis) => analysis.degradedSections ?? [])]),
  };
}

/** El detalle directo actualiza resultados sin perder el contexto enriquecido. */
export function mergeEvidenceDetail(context: EvidenceAnalysisDetailView | null, detail?: EvidenceAnalysisDetailView): EvidenceAnalysisDetailView | null {
  if (!detail) return context;
  if (!context || context.evidenceId !== detail.evidenceId) return detail;
  return {
    ...context, ...detail,
    driverName: detail.driverName ?? context.driverName,
    routeTitle: detail.routeTitle ?? context.routeTitle,
    vehicleId: detail.vehicleId ?? context.vehicleId,
    vehiclePlate: detail.vehiclePlate ?? context.vehiclePlate,
    orderLabel: detail.orderLabel ?? context.orderLabel,
    degradedSections: context.degradedSections,
    dimensional: mergeDimensional(context.dimensional, detail.dimensional),
  };
}

export function isAnalysisPending(status?: string | null) {
  return status === 'PENDING' || status === 'PROCESSING';
}
