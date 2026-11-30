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
 * resultado ambiguo). Desde V4 las distingue `messageCode`; en las alertas
 * anteriores, el mensaje guardado (en ingles antes de V4, en espanol despues).
 */
export function alertTypeLabel(
  type: string | null | undefined,
  message?: string | null,
  messageCode?: string | null,
): string {
  if (type === 'EVIDENCE_REVIEW_REQUIRED') {
    if (messageCode === 'EVIDENCE_OCR_FAILED') return OCR_FAILED_LABEL;
    if (!messageCode && message && /text recognition|no se pudo leer el texto/i.test(message)) {
      return OCR_FAILED_LABEL;
    }
  }
  return lookup(alertTypeLabels, type, 'Sin categoría');
}

type MessageParams = Record<string, unknown> | null | undefined;

const mismatchFieldLabels: Record<string, string> = {
  orderId: 'pedido',
  routeId: 'ruta',
  objectKey: 'archivo',
  sha256: 'huella del archivo',
};

function finiteParam(params: MessageParams, key: string): number | null {
  const value = params?.[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function signalText(params: MessageParams): string | null {
  const confidence = finiteParam(params, 'confidenceScore');
  return confidence === null ? null : `señal del proveedor ${Math.round(confidence)} %`;
}

function withDetails(base: string, details: (string | null)[], tail: string): string {
  const present = details.filter((detail): detail is string => Boolean(detail));
  return `${base}${present.length ? ` (${present.join(', ')})` : ''}${tail}`;
}

/** Textos de `AlertMessageCatalog` (ai-validation), redactados a partir del codigo y sus parametros. */
const alertMessages: Record<string, (params: MessageParams) => string> = {
  EVIDENCE_CONTEXT_MISMATCH: (params) => {
    const fields = Array.isArray(params?.mismatchedFields)
      ? params.mismatchedFields.filter((field): field is string => typeof field === 'string')
      : [];
    return withDetails(
      'Los datos de la evidencia no coinciden con los que registró el dispositivo',
      [fields.length ? fields.map((field) => mismatchFieldLabels[field] ?? field).join(', ') : null],
      '.',
    );
  },
  EVIDENCE_OCR_FAILED: () =>
    'No se pudo leer el texto del documento por un fallo del sistema, no del conductor; revísalo a mano.',
  EVIDENCE_CONTENT_UNRELATED: (params) => {
    const labelCount = finiteParam(params, 'labelCount');
    const labels = labelCount === null
      ? null
      : labelCount === 0
        ? 'sin etiquetas detectadas'
        : `${labelCount} ${labelCount === 1 ? 'etiqueta detectada' : 'etiquetas detectadas'}`;
    return withDetails(
      'La imagen no parece relacionada con una entrega o un incidente',
      [labels, signalText(params)],
      '; revísala antes de concluir.',
    );
  },
  EVIDENCE_RECAPTURE_REQUIRED: (params) => {
    const lowQuality = params?.lowQuality === true;
    const illegible = params?.illegible === true;
    const cause = lowQuality && illegible
      ? 'La foto es borrosa u oscura y el documento es ilegible'
      : illegible
        ? 'El documento de la foto es ilegible'
        : lowQuality
          ? 'La foto es borrosa u oscura'
          : 'La foto es borrosa, oscura o ilegible';
    return `${cause}; pide al conductor una nueva captura.`;
  },
  EVIDENCE_AMBIGUOUS: (params) =>
    withDetails('La IA no tiene suficiente certeza sobre la evidencia', [signalText(params)], '; revísala manualmente.'),
  TELEMETRY_MISSING: () =>
    'Sin datos de recorrido de la ruta: la validación quedó incompleta, pero no es un indicio de fraude.',
};

/**
 * Mensaje de la alerta para el gestor (R5). Con `messageCode` se redacta aqui; sin el (alertas
 * anteriores a V4) o con un codigo desconocido, se usa el `message` guardado por el backend.
 */
export function alertMessageText(
  messageCode: string | null | undefined,
  params?: MessageParams,
  fallbackMessage?: string | null,
): string | null {
  const fallback = fallbackMessage && fallbackMessage.trim() ? fallbackMessage : null;
  if (!messageCode || !messageCode.trim()) return fallback;
  const compose = alertMessages[messageCode];
  if (compose) return compose(params);
  return fallback ?? humanizeCode(messageCode);
}

/** `FraudRisk` (R3): categoria, no probabilidad. */
const fraudRiskLabels: Record<string, string> = {
  LOW: 'Bajo',
  MEDIUM: 'Medio',
  HIGH: 'Alto',
  NOT_EVALUATED: 'No evaluado',
};

const fraudRiskExplanations: Record<string, string> = {
  LOW: 'Validada con contexto completo: ninguna regla encontró indicios de fraude.',
  MEDIUM: 'Resultado ambiguo: hace falta que una persona revise la evidencia para decidir.',
  HIGH: 'Los metadatos son inconsistentes o el contenido no está relacionado con la evidencia declarada.',
  NOT_EVALUATED:
    'No se pudo evaluar (OCR fallido, calidad insuficiente o sin telemetría). No significa que el riesgo sea bajo.',
};

export function fraudRiskLabel(risk: string | null | undefined): string {
  return lookup(fraudRiskLabels, risk);
}

export function fraudRiskExplanation(risk: string | null | undefined): string {
  return (risk && fraudRiskExplanations[risk]) ?? 'Categoría de riesgo no catalogada.';
}

/** `DegradationReason` (R4): por que el analisis se hizo con menos datos. Ninguno es culpa del conductor. */
const degradationReasonLabels: Record<string, string> = {
  TELEMETRY_UNAVAILABLE: 'No se pudo consultar la telemetría de la ruta',
  TELEMETRY_EMPTY: 'La ruta no tiene datos de recorrido',
  EDGE_EVIDENCE_UNAVAILABLE: 'No se pudo leer el registro del dispositivo',
  OCR_FAILED: 'La lectura de texto (OCR) falló',
  OCR_DISABLED: 'La lectura de texto (OCR) está desactivada',
  VISION_NO_LABELS: 'El reconocimiento de imagen no devolvió etiquetas',
  DIMENSIONAL_ERROR: 'La validación dimensional falló',
  STUCK_PROCESSING_RECOVERED: 'El análisis se atascó y se volvió a encolar',
};

const degradationReasonExplanations: Record<string, string> = {
  TELEMETRY_UNAVAILABLE: 'El servicio de telemetría no respondió. Es un fallo del sistema, no del conductor.',
  TELEMETRY_EMPTY: 'El servicio respondió, pero sin puntos de recorrido para la ruta (o la evidencia no trae ruta).',
  EDGE_EVIDENCE_UNAVAILABLE: 'No hubo contraste con los metadatos que guardó el dispositivo al capturar.',
  OCR_FAILED: 'El documento necesitaba lectura de texto y Textract falló o expiró.',
  OCR_DISABLED: 'El documento necesitaba lectura de texto, pero Textract está desactivado en este entorno.',
  VISION_NO_LABELS: 'Sin etiquetas no hay señal del proveedor ni confianza visual que medir.',
  DIMENSIONAL_ERROR: 'Las tres dimensiones quedaron sin evaluar por un error interno.',
  STUCK_PROCESSING_RECOVERED: 'El procesamiento superó el tiempo máximo y se reintentó.',
};

export function degradationReasonLabel(code: string | null | undefined): string {
  return lookup(degradationReasonLabels, code);
}

export function degradationReasonExplanation(code: string | null | undefined): string | null {
  return (code && degradationReasonExplanations[code]) ?? null;
}

/** `FailureCode` (R4): codigo cerrado del ultimo fallo; `failureReason` trae el detalle crudo. */
const failureCodeLabels: Record<string, string> = {
  VISION_PROVIDER_ERROR: 'Fallo del proveedor de visión (Amazon Rekognition)',
  PERSISTENCE_ERROR: 'No se pudo guardar el resultado del análisis',
  UNEXPECTED_ERROR: 'Error inesperado del sistema',
};

export function failureCodeLabel(code: string | null | undefined): string {
  return lookup(failureCodeLabels, code);
}

/** `VisionService` (R2): servicios invocados de verdad en el analisis. */
const visionServiceLabels: Record<string, string> = {
  REKOGNITION_DETECT_LABELS: 'Amazon Rekognition: detección de etiquetas',
  TEXTRACT_DETECT_TEXT: 'Amazon Textract: lectura de texto (una página)',
  TEXTRACT_ASYNC: 'Amazon Textract: lectura de texto de un PDF (asíncrona)',
  SYNTHETIC_PDF_LABEL: 'Etiqueta «Documento» para un PDF (sin llamar a Rekognition)',
};

export function visionServiceLabel(code: string | null | undefined): string {
  return lookup(visionServiceLabels, code);
}

/** Veredicto dimensional. `NOT_APPLICABLE`: foto de entrega, sin evaluadores de incidente (R9.3). */
const verdictLabels: Record<string, string> = {
  COMPATIBLE: 'Aprobación sugerida',
  REVIEW_REQUIRED: 'Revisión requerida',
  INCONSISTENT: 'Rechazo sugerido',
  NOT_APPLICABLE: 'No aplica (foto de entrega)',
};

export function verdictLabel(verdict: string | null | undefined): string {
  return lookup(verdictLabels, verdict);
}

const captureSourceLabels: Record<string, string> = {
  CAMERA: 'Cámara de la app',
  GALLERY: 'Galería del teléfono',
};

export function captureSourceLabel(source: string | null | undefined): string {
  return lookup(captureSourceLabels, source);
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
