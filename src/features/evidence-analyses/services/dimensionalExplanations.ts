import type { DimensionalValidation, ReasonCode } from '../types/index.ts';

/** Nombre corto de cada motivo dimensional. */
export const reasonLabels: Record<ReasonCode, string> = {
  VISUAL_INCOMPATIBLE_SCENE: 'Escena visual incompatible',
  VISUAL_UNDETERMINED: 'Escena no determinable',
  GEO_MISMATCH: 'Ubicación no coincide',
  GEO_UNVERIFIABLE: 'Ubicación no verificable',
  GALLERY_CAPTURE_LOCATION_UNVERIFIED: 'Foto galería sin ubicación verificable',
  CONTEXT_TEMPORAL_MISMATCH: 'Fecha inconsistente',
  CONTEXT_PARTIAL_DATA: 'Datos parciales',
};

/** Qué significa cada motivo para el gestor y qué conviene hacer. */
export const reasonExplanations: Record<ReasonCode, string> = {
  VISUAL_INCOMPATIBLE_SCENE:
    'La foto muestra una escena distinta del tipo de incidente que declaró el conductor. Revisa si se eligió mal el tipo o si la foto no corresponde.',
  VISUAL_UNDETERMINED:
    'La IA no reconoció en la foto una vía, vehículos, daños ni condiciones climáticas que respalden el incidente. Puede ser una foto válida que la IA no sabe clasificar; revísala a simple vista.',
  GEO_MISMATCH:
    'La ubicación donde se tomó la foto está lejos del lugar declarado del incidente.',
  GEO_UNVERIFIABLE:
    'No hay datos de ubicación suficientes (o un lugar declarado) para comparar dónde se tomó la foto.',
  GALLERY_CAPTURE_LOCATION_UNVERIFIED:
    'La foto se eligió de la galería del teléfono, así que no se puede comprobar dónde se tomó. Es una regla antifraude: los metadatos de una foto guardada se pueden modificar.',
  CONTEXT_TEMPORAL_MISMATCH:
    'La fecha de captura queda fuera del periodo del incidente.',
  CONTEXT_PARTIAL_DATA:
    'Falta información para validar el contexto, normalmente la hora de captura. Las fotos de galería no la envían, porque no se puede verificar.',
};

export type DimensionalGuidance = {
  /** Mensaje general, solo cuando el origen explica por sí mismo la revisión manual. */
  notice: string | null;
  reasons: Array<{ code: ReasonCode; explanation: string }>;
};

/**
 * Explicación en lenguaje claro de un resultado dimensional. Una foto de galería siempre termina en
 * revisión manual por diseño (opción acordada: mantener la regla antifraude y explicarla mejor).
 */
export function explainDimensional(dimensional: DimensionalValidation): DimensionalGuidance {
  const fromGallery = dimensional.captureSource === 'GALLERY'
    || dimensional.reasonCodes.known.includes('GALLERY_CAPTURE_LOCATION_UNVERIFIED');
  return {
    notice: fromGallery
      ? 'Foto subida desde la galería: por seguridad no se puede verificar dónde ni cuándo se tomó, así que siempre requiere revisión manual. Para validaciones automáticas, pide al conductor que use la cámara de la app.'
      : null,
    reasons: dimensional.reasonCodes.known.map((code) => ({ code, explanation: reasonExplanations[code] })),
  };
}
