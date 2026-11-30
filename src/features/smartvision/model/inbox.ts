/**
 * Cifras y orden de la bandeja de Alertas IA (ux-foundations R2.6, R10.4). Lógica pura: la página
 * la pinta y los tests la fijan.
 */
import type { Alert, AlertSeverity, AlertStatus } from '@/features/alerts/types';
import { statusOrder, statusSpec, type Tone } from '@/lib/domain/statuses';
import { parseApiDate } from '@/utils/dates';
import { alertTypeLabel } from '@/utils/smartvisionLabels';

export const ALERT_SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const satisfies readonly AlertSeverity[];
export const ALERT_STATUSES = ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'] as const satisfies readonly AlertStatus[];
/** Severidad "alta" en la bandeja: crítica o alta, en el orden del mapa de estados. */
export const HIGH_SEVERITIES: AlertSeverity[] = ['CRITICAL', 'HIGH'];

export function isHighSeverity(severity: AlertSeverity): boolean {
  return HIGH_SEVERITIES.includes(severity);
}

export type InboxCounts = {
  total: number;
  open: number;
  /** Abiertas y de severidad crítica o alta: lo primero que hay que atender (U09). */
  highOpen: number;
  acknowledged: number;
  resolved: number;
  /** La más reciente, para "Última: hace 2 h". */
  latestCreatedAt: string | null;
  /** La abierta más antigua, para "La más antigua: hace 3 d". */
  oldestOpenCreatedAt: string | null;
};

const time = (iso: string | null | undefined) => parseApiDate(iso)?.getTime() ?? Number.NaN;

export function inboxCounts(alerts: Alert[]): InboxCounts {
  let latest: Alert | null = null;
  let oldestOpen: Alert | null = null;
  const counts = { total: alerts.length, open: 0, highOpen: 0, acknowledged: 0, resolved: 0 };
  for (const alert of alerts) {
    if (alert.status === 'OPEN') {
      counts.open += 1;
      if (isHighSeverity(alert.severity)) counts.highOpen += 1;
      if (!oldestOpen || time(alert.createdAt) < time(oldestOpen.createdAt)) oldestOpen = alert;
    } else if (alert.status === 'ACKNOWLEDGED') {
      counts.acknowledged += 1;
    } else if (alert.status === 'RESOLVED') {
      counts.resolved += 1;
    }
    if (!latest || time(alert.createdAt) > time(latest.createdAt)) latest = alert;
  }
  return { ...counts, latestCreatedAt: latest?.createdAt ?? null, oldestOpenCreatedAt: oldestOpen?.createdAt ?? null };
}

/**
 * Comparación ascendente por el orden semántico del mapa de estados: de menos a más grave
 * (`LOW` → `CRITICAL`), o del primer estado al último. Desc da "más grave primero".
 */
export function compareByStatusOrder(domain: 'alert.severity' | 'alert.status', left: string, right: string): number {
  return statusSpec(domain, right).order - statusSpec(domain, left).order;
}

/** Ascendente por fecha: la más antigua primero. Una fecha ilegible va al final. */
export function compareByCreatedAt(left: string, right: string): number {
  const a = time(left);
  const b = time(right);
  if (Number.isNaN(a) || Number.isNaN(b)) return Number.isNaN(a) ? (Number.isNaN(b) ? 0 : 1) : -1;
  return a - b;
}

export function filterBySeverity(alerts: Alert[], severities: readonly AlertSeverity[]): Alert[] {
  return severities.length === 0 ? alerts : alerts.filter((alert) => severities.includes(alert.severity));
}

export type CategoryRow = {
  id: string;
  name: string;
  count: number;
  /** La severidad más alta del tipo. */
  severity: AlertSeverity;
  tone: Tone;
};

const UNCATEGORIZED = '__uncategorized__';

/** Alertas por tipo, de más a menos, con el tono de la severidad más alta de cada tipo. */
export function buildCategories(alerts: Alert[]): CategoryRow[] {
  const rank = statusOrder('alert.severity');
  const grouped = new Map<string, { count: number; severity: AlertSeverity; sample: Alert }>();
  for (const alert of alerts) {
    const id = alert.type ?? UNCATEGORIZED;
    const current = grouped.get(id);
    if (!current) {
      grouped.set(id, { count: 1, severity: alert.severity, sample: alert });
    } else {
      current.count += 1;
      if (rank.indexOf(alert.severity) < rank.indexOf(current.severity)) current.severity = alert.severity;
    }
  }
  return [...grouped.entries()]
    .map(([id, group]) => ({
      id,
      name: id === UNCATEGORIZED ? 'Sin categoría' : alertTypeLabel(group.sample.type, group.sample.message, group.sample.messageCode),
      count: group.count,
      severity: group.severity,
      tone: statusSpec('alert.severity', group.severity).tone,
    }))
    .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, 'es'));
}
