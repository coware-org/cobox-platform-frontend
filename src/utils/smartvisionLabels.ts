/**
 * Diccionario de codigos de SmartVision (ai-validation) para el gestor.
 * Un codigo desconocido nunca rompe ni sale vacio: se muestra legible.
 */

const EMPTY = '—';

/** `NEW_BACKEND_RULE` -> `New Backend Rule`. */
export function humanizeCode(value: string | null | undefined, empty = EMPTY): string {
  if (!value || !value.trim()) return empty;
  return value
    .trim()
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function lookup(labels: Record<string, string>, value: string | null | undefined, empty = EMPTY): string {
  if (!value || !value.trim()) return empty;
  return labels[value] ?? humanizeCode(value, empty);
}

/** Tipos de `ai_alerts.type` emitidos por `AiValidationRuleEvaluator`. */
const alertTypeLabels: Record<string, string> = {
  EVIDENCE_CONTEXT_MISMATCH: 'Los datos de la evidencia no coinciden con los registrados en el dispositivo',
  EVIDENCE_REVIEW_REQUIRED: 'La IA no tiene suficiente certeza; revisa la foto',
  EVIDENCE_CONTENT_UNRELATED: 'La imagen no parece relacionada con una entrega o incidente',
  EVIDENCE_RECAPTURE_REQUIRED: 'La foto es borrosa, oscura o ilegible',
  TELEMETRY_MISSING: 'Sin datos de recorrido de la ruta: validación incompleta',
};

const OCR_FAILED_LABEL = 'No se pudo leer el texto del documento (fallo del sistema, no del conductor)';

/**
 * `EVIDENCE_REVIEW_REQUIRED` se emite por dos reglas distintas (OCR fallido o
 * resultado ambiguo); el mensaje de la alerta permite distinguirlas.
 */
export function alertTypeLabel(type: string | null | undefined, message?: string | null): string {
  if (type === 'EVIDENCE_REVIEW_REQUIRED' && message && /text recognition/i.test(message)) {
    return OCR_FAILED_LABEL;
  }
  return lookup(alertTypeLabels, type, 'Sin categoría');
}

/** Tipos de incidente: los creados desde una alerta llevan el prefijo `SMARTVISION_`. */
export function incidentTypeLabel(type: string | null | undefined): string {
  if (!type || !type.trim()) return EMPTY;
  if (type.startsWith('SMARTVISION_')) {
    return `SmartVision: ${alertTypeLabel(type.slice('SMARTVISION_'.length))}`;
  }
  return type;
}

const evidenceTypeLabels: Record<string, string> = {
  DELIVERY_PHOTO: 'Foto de entrega',
  INCIDENT_PHOTO: 'Foto de incidente',
};

export function evidenceTypeLabel(type: string | null | undefined): string {
  return lookup(evidenceTypeLabels, type);
}

const locationSourceLabels: Record<string, string> = {
  DEVICE_AT_CAPTURE: 'GPS al tomar la foto',
  DEVICE_AT_UPLOAD: 'GPS al subirla',
  EXIF: 'Metadatos de la foto',
  NONE: 'Sin ubicación',
};

export function locationSourceLabel(source: string | null | undefined): string {
  return lookup(locationSourceLabels, source);
}

const ocrStatusLabels: Record<string, string> = {
  NOT_APPLICABLE: 'No aplica',
  TEXT_DETECTED: 'Texto leído',
  NO_TEXT_DETECTED: 'Sin texto legible',
  FAILED: 'No se pudo leer (fallo del sistema)',
};

export function ocrStatusLabel(status: string | null | undefined): string {
  return lookup(ocrStatusLabels, status);
}

/** Estado del ANALISIS de evidencia (`AnalysisStatus`). */
const analysisStatusLabels: Record<string, string> = {
  PENDING: 'Pendiente',
  PROCESSING: 'Procesando',
  COMPLETED: 'Completada',
  FAILED: 'Fallida',
  REVIEW_REQUIRED: 'Requiere revisión',
  RECAPTURE_REQUIRED: 'Requiere recaptura',
  FRAUD_SUSPECTED: 'Fraude sospechado',
  DEGRADED: 'Validación incompleta',
};

const analysisStatusDescriptions: Record<string, string> = {
  DEGRADED: 'Validación incompleta: sin datos de recorrido de la ruta',
};

export function analysisStatusLabel(status: string | null | undefined): string {
  return lookup(analysisStatusLabels, status, 'Sin estado');
}

export function analysisStatusDescription(status: string | null | undefined): string | null {
  return status ? analysisStatusDescriptions[status] ?? null : null;
}

/** Estado de la ALERTA (`AlertStatus`). */
const alertStatusLabels: Record<string, string> = {
  OPEN: 'Abierta',
  ACKNOWLEDGED: 'Reconocida',
  RESOLVED: 'Resuelta',
};

export function alertStatusLabel(status: string | null | undefined): string {
  return lookup(alertStatusLabels, status, 'Sin estado');
}
