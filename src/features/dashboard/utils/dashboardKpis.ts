import type { OperationsDashboard, RouteSummary } from '../types';
import { degradedSections } from '../../../utils/smartvision.ts';

/** Secciones que el BFF degrada por separado (DesktopAggregationQueryServiceImpl.optionalSection). */
export type DashboardSection = 'fleet' | 'deliveries' | 'incidents' | 'maintenance';

export const MISSING_COUNT_REASON = 'El servidor no envió este conteo.';

const KPI_SECTIONS = {
  totalVehicles: 'fleet',
  totalDrivers: 'fleet',
  totalRoutes: 'fleet',
  activeRoutes: 'fleet',
  unassignedRoutes: 'fleet',
  totalOrders: 'deliveries',
  openIncidents: 'incidents',
  totalIncidents: 'incidents',
  openMaintenance: 'maintenance',
} as const satisfies Record<string, DashboardSection>;

export type DashboardKpiKey = keyof typeof KPI_SECTIONS;

export type DashboardKpis = Record<DashboardKpiKey, number | null> & {
  unassignedRouteList: RouteSummary[];
  /** Motivo de cada KPI en null: la seccion degradada o un conteo que no llego. */
  reasons: Partial<Record<DashboardKpiKey, string>>;
  /** Seccion degradada -> motivo. Puede traer secciones que el dashboard no conoce. */
  unavailableSections: Partial<Record<DashboardSection, string>> & Record<string, string>;
};

/**
 * Los KPIs salen de los conteos del BFF y nunca del largo de las listas, que son muestras de como
 * mucho 10 elementos. Un conteo que no llega es desconocido (null), no 0 ni list.length.
 *
 * Cuando un servicio cae, el BFF responde ceros (sus DTO usan long primitivo) y anota el fallo en
 * degradedSections: esos ceros no son datos, asi que todos los KPIs de la seccion pasan a null.
 */
export function dashboardKpis(data: OperationsDashboard): DashboardKpis {
  const unavailableSections: Record<string, string> = {};
  for (const { section, reason } of degradedSections(data)) {
    unavailableSections[section] = unavailableSections[section] ? `${unavailableSections[section]} · ${reason}` : reason;
  }

  const raw: Record<DashboardKpiKey, number | undefined> = {
    totalVehicles: data.fleet.totalVehicles,
    totalDrivers: data.fleet.totalDrivers,
    totalRoutes: data.fleet.totalRoutes,
    activeRoutes: data.fleet.activeRoutesCount,
    unassignedRoutes: data.fleet.unassignedRoutesCount,
    totalOrders: data.deliveries.totalOrders,
    openIncidents: data.incidents.openIncidentsCount,
    totalIncidents: data.incidents.totalIncidents,
    openMaintenance: data.maintenance.totalOpenWork,
  };

  const values = {} as Record<DashboardKpiKey, number | null>;
  const reasons: DashboardKpis['reasons'] = {};
  for (const key of Object.keys(KPI_SECTIONS) as DashboardKpiKey[]) {
    const value = raw[key];
    const known = typeof value === 'number' && Number.isFinite(value);
    const reason = unavailableSections[KPI_SECTIONS[key]] ?? (known ? undefined : MISSING_COUNT_REASON);
    values[key] = reason || !known ? null : value;
    if (reason) reasons[key] = reason;
  }

  return {
    ...values,
    unassignedRouteList: unavailableSections.fleet ? [] : data.fleet.unassignedRoutes ?? [],
    reasons,
    unavailableSections,
  };
}
