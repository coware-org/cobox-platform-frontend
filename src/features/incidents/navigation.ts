/** Ruta del detalle de un incidente por su UUID (`incidentId`). */
export function incidentPath(incidentId: string): string {
  return `/incidents?incidentId=${encodeURIComponent(incidentId)}`;
}
