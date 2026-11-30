const NOT_AVAILABLE = 'No disponible';

function isScore(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * `confidenceScore`: senal del proveedor de vision (media de confianzas de las
 * etiquetas de Rekognition), ya en escala 0–100.
 */
export function formatProviderSignal(value: number | null | undefined): string {
  if (!isScore(value) || value < 0 || value > 100) return NOT_AVAILABLE;
  return `${Math.round(value)}%`;
}

export type FraudScoreDisplay = { value: string; note: string | null };

/**
 * `fraudScore` (0–1). Con el analisis DEGRADED (sin telemetria) el backend
 * envia 0.0, pero el riesgo no se evaluo: mostrar "0%" afirmaria riesgo nulo.
 */
export function fraudScoreDisplay(
  status: string | null | undefined,
  fraudScore: number | null | undefined,
): FraudScoreDisplay {
  if (status === 'DEGRADED') {
    return {
      value: 'No evaluado',
      note: 'Contexto insuficiente: sin datos de recorrido de la ruta no se pudo evaluar el riesgo de fraude.',
    };
  }
  if (!isScore(fraudScore) || fraudScore < 0 || fraudScore > 1) return { value: NOT_AVAILABLE, note: null };
  return { value: `${Math.round(fraudScore * 100)}%`, note: null };
}
