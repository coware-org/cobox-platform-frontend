const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Activo',
  AVAILABLE: 'Disponible',
  CANCELLED: 'Cancelado',
  CLOSED: 'Cerrado',
  COMPLETED: 'Completado',
  CRITICAL: 'Crítica',
  DELIVERED: 'Entregado',
  ESCALATED: 'Escalado',
  HIGH: 'Alta',
  INACTIVE: 'Inactivo',
  IN_MAINTENANCE: 'En mantenimiento',
  IN_PROGRESS: 'En progreso',
  IN_TRANSIT: 'En transito',
  LOW: 'Baja',
  MEDIUM: 'Media',
  ON_BREAK: 'En descanso',
  ON_ROUTE: 'En ruta',
  OPEN: 'Abierto',
  OPERATIONAL: 'Operativo',
  OUT_OF_SERVICE: 'Fuera de servicio',
  PENDING: 'Pendiente',
  PLANNED: 'Planificado',
  PROCESSING: 'En proceso',
  READY_FOR_DISPATCH: 'Listo para despacho',
  RECEIVED: 'Recibido',
  RESOLVED: 'Resuelto',
  SCHEDULED: 'Programado',
  UNAVAILABLE: 'No disponible',
  UNKNOWN: 'Sin estado',
};

export function formatStatusLabel(value: string | null | undefined) {
  if (!value) return 'Sin estado';
  return STATUS_LABELS[value] ?? value.replaceAll('_', ' ').toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase());
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return 'Sin fecha';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Sin fecha';

  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatWeight(value: number | null | undefined) {
  if (value == null) return 'Sin peso';
  return `${value.toLocaleString('es-PE')} kg`;
}

export function formatCurrency(amount: number | null | undefined, currency: string | null | undefined) {
  if (amount == null) return 'Sin costo';
  try {
    return new Intl.NumberFormat('es-PE', {
      style: 'currency',
      currency: currency ?? 'PEN',
    }).format(amount);
  } catch {
    return `${amount.toLocaleString('es-PE')} ${currency ?? 'PEN'}`;
  }
}
