/** Ruta del detalle de un incidente por su UUID (`incidentId`). */
export function incidentPath(incidentId: string): string {
  return `/incidents?incidentId=${encodeURIComponent(incidentId)}`;
}

type Target = {
  /** `?incidentId=`: el incidente exacto, sea cual sea su origen. */
  incidentId?: string | null;
  /** `?sourceAlertId=`: enlaces anteriores, resueltos por la alerta de origen. */
  sourceAlertId?: string | null;
  /** UUID del incidente encontrado para `sourceAlertId`. */
  sourceIncidentId?: string | null;
};

/**
 * Incidente que la url pide abrir, con una clave para abrirlo una sola vez (cerrar el detalle no
 * debe volver a abrirlo). `incidentId` gana: un incidente del conductor vinculado a una alerta no
 * tiene esa alerta como `sourceAlertId`.
 */
export function incidentToOpen<T extends { incidentId: string }>(
  incidents: T[],
  target: Target,
): { key: string; incident: T } | null {
  const wanted = target.incidentId ?? target.sourceIncidentId ?? null;
  if (!wanted) return null;
  const incident = incidents.find((item) => item.incidentId === wanted);
  if (!incident) return null;
  const key = target.incidentId ? `id:${target.incidentId}` : `alert:${target.sourceAlertId ?? wanted}`;
  return { key, incident };
}
