import {
  analysisStatusLabel,
  captureSourceLabel,
  degradationReasonExplanation,
  degradationReasonLabel,
  evidenceTypeLabel,
  failureCodeLabel,
  fraudRiskExplanation,
  fraudRiskLabel,
  locationSourceLabel,
  ocrStatusLabel,
  verdictLabel,
  visionServiceLabel,
} from '../../../utils/smartvisionLabels.ts';
import { explainDimensional, reasonExplanations, reasonLabels } from './dimensionalExplanations.ts';
import type { DetectedLabel, EvidenceAnalysisDetailView, ReasonCode } from '../types/index.ts';

/**
 * Una metrica del analisis (R10.2). Un null del backend nunca se pinta como 0: es `not_measured`
 * (se debia medir y no hay dato) o `not_applicable` (no tiene sentido medirlo), siempre con motivo.
 */
export type Measured<T> =
  | { kind: 'value'; value: T }
  | { kind: 'not_measured'; reason: string }
  | { kind: 'not_applicable'; reason: string };

export const value = <T>(item: T): Measured<T> => ({ kind: 'value', value: item });
export const notMeasured = <T>(reason: string): Measured<T> => ({ kind: 'not_measured', reason });
export const notApplicable = <T>(reason: string): Measured<T> => ({ kind: 'not_applicable', reason });

/** Texto de una metrica: el valor formateado, o "No medido" / "No aplica" con su motivo aparte. */
export function measuredText<T>(item: Measured<T>, format: (value: T) => string): string {
  if (item.kind === 'value') return format(item.value);
  return item.kind === 'not_applicable' ? 'No aplica' : 'No medido';
}

/** Vista desde la que se mira el analisis: decide encabezado y enfasis (02b §5). */
export type AiAnalysisContext = 'alert' | 'evidence' | 'incident';

export type Tone = 'ok' | 'warn' | 'bad' | 'neutral';
export type Dimension = { label: string; tone: Tone };

export type AiAnalysisView = {
  evidenceId: string | null;
  evidenceTypeLabel: string;
  status: string | null;
  statusLabel: string;
  conclusion: { headline: string; verdict: string | null; verdictLabel: string | null; action: string | null; tone: Tone };
  reasons: Array<{ code: string; label: string; explanation: string | null; known: boolean }>;
  degradations: Array<{ code: string; label: string; explanation: string | null }>;
  failure: { code: string | null; label: string } | null;
  notice: string | null;
  dimensions: {
    visual: Measured<Dimension>;
    geographic: Measured<Dimension>;
    context: Measured<Dimension>;
    visualConfidence: Measured<number>;
  };
  fraudRisk: Measured<{ category: string; label: string; explanation: string; tone: Tone }>;
  capture: {
    captureSource: Measured<string>;
    locationSource: Measured<string>;
  };
  technical: {
    visionServices: Measured<string[]>;
    providerSignal: Measured<number>;
    ocrStatus: Measured<string>;
    attemptCount: Measured<number>;
    labels: Measured<DetectedLabel[]>;
    provider: string | null;
    backendSummary: string | null;
    failureDetail: string | null;
    ocrText: string | null;
    createdAt: string | null;
    processedAt: string | null;
  };
};

const PENDING = new Set(['PENDING', 'PROCESSING']);

const visualDimensions: Record<string, Dimension> = {
  COMPATIBLE: { label: 'Compatible', tone: 'ok' },
  INCOMPATIBLE: { label: 'Incompatible', tone: 'bad' },
  UNDETERMINED: { label: 'No determinable', tone: 'warn' },
};
const geographicDimensions: Record<string, Dimension> = {
  MATCH: { label: 'Coincide', tone: 'ok' },
  MISMATCH: { label: 'No coincide', tone: 'bad' },
  UNVERIFIABLE: { label: 'No verificable', tone: 'warn' },
};
const contextDimensions: Record<string, Dimension> = {
  COMPATIBLE: { label: 'Compatible', tone: 'ok' },
  PARTIAL: { label: 'Datos parciales', tone: 'warn' },
  INCONSISTENT: { label: 'Inconsistente', tone: 'bad' },
};

const actionLabels: Record<string, string> = {
  AUTO_APPROVE: 'Proceder con cierre automático',
  MANUAL_REVIEW: 'Inspeccionar evidencia manualmente',
  REJECT: 'Solicitar aclaración o desestimar',
};

const verdictHeadlines: Record<string, { headline: string; tone: Tone }> = {
  COMPATIBLE: { headline: 'Lo que se ve, dónde y cuándo se tomó coincide con lo declarado.', tone: 'ok' },
  REVIEW_REQUIRED: { headline: 'Alguna dimensión no se pudo verificar: hace falta una revisión manual.', tone: 'warn' },
  INCONSISTENT: { headline: 'La evidencia contradice lo declarado.', tone: 'bad' },
  NOT_APPLICABLE: {
    headline: 'Foto de entrega: la validación dimensional de incidentes no se le aplica.',
    tone: 'neutral',
  },
};

const statusHeadlines: Record<string, { headline: string; tone: Tone }> = {
  PENDING: { headline: 'El análisis está en cola.', tone: 'neutral' },
  PROCESSING: { headline: 'El análisis está en curso.', tone: 'neutral' },
  COMPLETED: { headline: 'Evidencia validada.', tone: 'ok' },
  REVIEW_REQUIRED: { headline: 'La evidencia requiere una revisión manual.', tone: 'warn' },
  RECAPTURE_REQUIRED: { headline: 'Hay que pedir al conductor una nueva captura.', tone: 'warn' },
  FRAUD_SUSPECTED: { headline: 'Sospecha de fraude: revisa la evidencia antes de aceptarla.', tone: 'bad' },
  DEGRADED: { headline: 'Validación incompleta: faltaron datos para comprobar la evidencia.', tone: 'warn' },
};

const fraudTones: Record<string, Tone> = { LOW: 'ok', MEDIUM: 'warn', HIGH: 'bad' };

function isScore(item: number | null | undefined, max: number): item is number {
  return typeof item === 'number' && Number.isFinite(item) && item >= 0 && item <= max;
}

function conclusion(analysis: EvidenceAnalysisDetailView): AiAnalysisView['conclusion'] {
  const verdict = analysis.dimensional?.verdict ?? null;
  const recommendation = analysis.dimensional?.recommendation ?? null;
  const action = recommendation ? actionLabels[recommendation] ?? recommendation : null;
  const status = analysis.status ?? '';
  if (status === 'FAILED') {
    const cause = analysis.failureCode ? `: ${failureCodeLabel(analysis.failureCode).toLowerCase()}` : '';
    return { headline: `El análisis falló${cause}.`, verdict, verdictLabel: null, action, tone: 'bad' };
  }
  if (PENDING.has(status)) {
    return { ...statusHeadlines[status], verdict: null, verdictLabel: null, action: null };
  }
  const byVerdict = verdict ? verdictHeadlines[verdict] : undefined;
  const byStatus = statusHeadlines[status];
  const base = byVerdict ?? byStatus ?? { headline: analysisStatusLabel(analysis.status), tone: 'neutral' as Tone };
  return { ...base, verdict, verdictLabel: verdict ? verdictLabel(verdict) : null, action };
}

/** Por que una dimension no tiene dato, a partir de lo que dice el propio analisis. */
function missingDimensionReason(analysis: EvidenceAnalysisDetailView): string {
  const reasons = analysis.degradationReasons ?? [];
  if (PENDING.has(analysis.status ?? '')) return 'El análisis todavía no ha terminado.';
  if (reasons.includes('DIMENSIONAL_ERROR')) return 'La validación dimensional falló por un error del sistema.';
  if (analysis.status === 'FAILED') return 'El análisis falló antes de evaluar las dimensiones.';
  return 'No hay evaluación dimensional para esta evidencia (análisis anterior a la validación dimensional).';
}

function dimension(
  raw: string | null | undefined,
  vocabulary: Record<string, Dimension>,
  analysis: EvidenceAnalysisDetailView,
  notApplicableReason: string | null,
): Measured<Dimension> {
  if (notApplicableReason) return notApplicable(notApplicableReason);
  if (!raw) return notMeasured(missingDimensionReason(analysis));
  return value(vocabulary[raw] ?? { label: raw, tone: 'neutral' });
}

function visualConfidence(analysis: EvidenceAnalysisDetailView, notApplicableReason: string | null): Measured<number> {
  if (notApplicableReason) return notApplicable(notApplicableReason);
  const confidence = analysis.dimensional?.visualConfidence ?? null;
  if (isScore(confidence, 1)) return value(confidence);
  if ((analysis.degradationReasons ?? []).includes('VISION_NO_LABELS')) {
    return notMeasured('El reconocimiento de imagen no devolvió etiquetas: no hay certeza visual que medir.');
  }
  return notMeasured(analysis.dimensional?.visualAssessment
    ? 'La validación visual no informó su certeza.'
    : missingDimensionReason(analysis));
}

function fraudRisk(analysis: EvidenceAnalysisDetailView): AiAnalysisView['fraudRisk'] {
  const risk = analysis.fraudRisk ?? null;
  const status = analysis.status ?? '';
  if (risk === 'NOT_EVALUATED') return notMeasured(fraudRiskExplanation(risk));
  if (risk) {
    return value({ category: risk, label: fraudRiskLabel(risk), explanation: fraudRiskExplanation(risk), tone: fraudTones[risk] ?? 'neutral' });
  }
  if (PENDING.has(status)) return notMeasured('El análisis todavía no ha terminado.');
  if (status === 'FAILED') return notMeasured('El análisis falló antes de evaluar el riesgo.');
  // fraudScore no se usa: era una constante por regla, no una probabilidad (R3).
  return notMeasured('Análisis anterior a la evaluación del riesgo por categoría: no hay dato.');
}

function providerSignal(analysis: EvidenceAnalysisDetailView): Measured<number> {
  if (isScore(analysis.confidence, 100)) return value(analysis.confidence);
  if (PENDING.has(analysis.status ?? '')) return notMeasured('El análisis todavía no ha terminado.');
  if ((analysis.degradationReasons ?? []).includes('VISION_NO_LABELS') || analysis.labels?.length === 0) {
    return notMeasured('El proveedor no devolvió etiquetas, así que no hay señal que medir.');
  }
  return notMeasured('El proveedor de visión no devolvió una señal para esta evidencia.');
}

function ocrStatus(analysis: EvidenceAnalysisDetailView): Measured<string> {
  const status = analysis.ocrStatus ?? null;
  if (status === 'NOT_APPLICABLE') return notApplicable('La evidencia no requiere lectura de texto: Textract no se invocó.');
  if (status) return value(ocrStatusLabel(status));
  return notMeasured(PENDING.has(analysis.status ?? '')
    ? 'El análisis todavía no ha terminado.'
    : 'No consta el resultado del OCR (análisis anterior a su registro).');
}

function attemptCount(analysis: EvidenceAnalysisDetailView): Measured<number> {
  const count = analysis.attemptCount;
  // ai-validation envia 0 en los registros anteriores a V4: ahi 0 es "sin dato", no "ningun intento".
  if (typeof count === 'number' && Number.isFinite(count) && count > 0) return value(count);
  return notMeasured('No consta el número de intentos (análisis anterior a su registro).');
}

function visionServices(analysis: EvidenceAnalysisDetailView): Measured<string[]> {
  const services = analysis.visionServices ?? [];
  if (services.length > 0) return value(services.map((service) => visionServiceLabel(service)));
  if (PENDING.has(analysis.status ?? '')) return notMeasured('El análisis todavía no ha terminado.');
  return notMeasured('No consta ningún servicio invocado (análisis anterior a su registro, o sin llamada al proveedor).');
}

function labels(analysis: EvidenceAnalysisDetailView): Measured<DetectedLabel[]> {
  const detected = analysis.labels ?? analysis.detectedLabels?.map((name) => ({ name, confidence: null })) ?? null;
  if (detected && detected.length > 0) return value(detected);
  if (PENDING.has(analysis.status ?? '')) return notMeasured('El análisis todavía no ha terminado.');
  return notMeasured(detected ? 'El proveedor no devolvió etiquetas.' : 'No constan etiquetas para esta evidencia.');
}

function isReasonCode(code: string): code is ReasonCode {
  return code in reasonLabels;
}

/** Modelo de vista normalizado de `<AiAnalysisCard>`: lo que se ve no depende de la vista que lo use. */
export function toAiAnalysisView(analysis: EvidenceAnalysisDetailView): AiAnalysisView {
  const dimensional = analysis.dimensional;
  const notApplicableReason = dimensional?.verdict === 'NOT_APPLICABLE'
    ? 'Las fotos de entrega no pasan por la validación dimensional de incidentes.'
    : null;
  const codes = dimensional ? [...dimensional.reasonCodes.known, ...dimensional.reasonCodes.unknown] : [];
  const captureSource = analysis.captureSource ?? dimensional?.captureSource ?? null;

  return {
    evidenceId: analysis.evidenceId,
    evidenceTypeLabel: evidenceTypeLabel(analysis.evidenceType),
    status: analysis.status,
    statusLabel: analysisStatusLabel(analysis.status),
    conclusion: conclusion(analysis),
    reasons: codes.map((code) => isReasonCode(code)
      ? { code, label: reasonLabels[code], explanation: reasonExplanations[code], known: true }
      : { code, label: code, explanation: null, known: false }),
    degradations: (analysis.degradationReasons ?? []).map((code) => ({
      code,
      label: degradationReasonLabel(code),
      explanation: degradationReasonExplanation(code),
    })),
    failure: analysis.failureCode || analysis.status === 'FAILED'
      ? { code: analysis.failureCode ?? null, label: analysis.failureCode ? failureCodeLabel(analysis.failureCode) : 'Fallo sin código registrado' }
      : null,
    notice: dimensional ? explainDimensional(dimensional).notice : null,
    dimensions: {
      visual: dimension(dimensional?.visualAssessment, visualDimensions, analysis, notApplicableReason),
      geographic: dimension(dimensional?.geographicAssessment, geographicDimensions, analysis, notApplicableReason),
      context: dimension(dimensional?.contextAssessment, contextDimensions, analysis, notApplicableReason),
      visualConfidence: visualConfidence(analysis, notApplicableReason),
    },
    fraudRisk: fraudRisk(analysis),
    capture: {
      captureSource: captureSource
        ? value(captureSourceLabel(captureSource))
        : notMeasured('La app no declaró si la foto se tomó con la cámara o se eligió de la galería.'),
      locationSource: analysis.locationSource
        ? value(locationSourceLabel(analysis.locationSource))
        : notMeasured('La app no declaró de dónde sale la ubicación de la captura.'),
    },
    technical: {
      visionServices: visionServices(analysis),
      providerSignal: providerSignal(analysis),
      ocrStatus: ocrStatus(analysis),
      attemptCount: attemptCount(analysis),
      labels: labels(analysis),
      provider: analysis.provider,
      backendSummary: analysis.summary,
      failureDetail: analysis.failureReason,
      ocrText: analysis.ocrText ?? null,
      createdAt: analysis.createdAt,
      processedAt: analysis.processedAt,
    },
  };
}

export const formatPercent01 = (item: number): string => `${Math.round(item * 100)}%`;
export const formatPercent100 = (item: number): string => `${Math.round(item)}%`;
