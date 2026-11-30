/**
 * Motivo de un reporte fallido para el gestor (report-snapshots-web R2.5, ux-foundations R3.3 y
 * U24). report-service escribe `failureReason` para quien opera la plataforma ("gold", el job de
 * analytics, los logs); aquí se dice qué pasó y qué puede hacer el gestor, sin esa jerga.
 */

const SUPPORT = 'si persiste, crea un ticket en Soporte';

const KNOWN: { pattern: RegExp; message: (match: RegExpMatchArray) => string }[] = [
  {
    pattern: /gold se constru[yi]/i,
    message: () => 'Los datos de este periodo todavía no están consolidados: se consolidan una vez al día. Vuelve a generarlo mañana.',
  },
  {
    pattern: /gold no tiene datos de este periodo/i,
    message: () => 'No hay datos de este periodo: es anterior al inicio de los registros. Elige un periodo más reciente.',
  },
  {
    pattern: /gold tiene (\d+) h sin actualizarse/i,
    message: ([, hours]) =>
      `Los datos para reportes llevan ${hours} h sin actualizarse, así que el reporte no sería fiable. Vuelve a generarlo más tarde; ${SUPPORT}.`,
  },
  {
    pattern: /capa de datos \(gold\) a[uú]n no existe/i,
    message: () => `Todavía no hay datos consolidados para generar reportes. Vuelve a intentarlo más tarde; ${SUPPORT}.`,
  },
  {
    pattern: /capa de datos a[uú]n no tiene el modelo/i,
    message: () => 'Esta plantilla todavía no tiene sus datos preparados. Crea un ticket en Soporte.',
  },
  {
    pattern: /no tiene permiso de lectura/i,
    message: () => 'El servicio de reportes no puede leer los datos de esta plantilla. Crea un ticket en Soporte.',
  },
  {
    pattern: /^Error interno al generar el reporte/i,
    message: () => 'Ocurrió un error inesperado al generar el reporte. Puedes volver a generarlo.',
  },
];

/** Palabras de un motivo pensado para quien opera la plataforma, no para el gestor. */
const JARGON = /\bgold\b|analytics|report-service|\blogs?\b|\bdbt\b|\bsql\b|exception|[a-z]+_[a-z]+/i;

export const UNKNOWN_FAILURE = 'No se conoce el motivo.';
export const GENERIC_FAILURE = `No se pudo generar el reporte con los datos disponibles. Vuelve a intentarlo más tarde; ${SUPPORT}.`;

export function runFailureMessage(reason: string | null | undefined): string {
  const text = reason?.trim();
  if (!text) return UNKNOWN_FAILURE;
  for (const { pattern, message } of KNOWN) {
    const match = text.match(pattern);
    if (match) return message(match);
  }
  return JARGON.test(text) ? GENERIC_FAILURE : text;
}
