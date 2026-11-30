import type { OperationsDashboard, RouteSummary } from '../types';

export type DashboardKpis = {
  activeRoutes: number;
  unassignedRoutes: number | null;
  unassignedRouteList: RouteSummary[];
  openIncidents: number;
};

/**
 * Los KPIs salen de los conteos del BFF y no del largo de las listas, que son muestras de
 * como mucho 10 elementos. Si el BFF desplegado aun no envia los conteos, se cae al largo de
 * la lista para no romper; las rutas sin asignar quedan en null (desconocido) en ese caso.
 */
export function dashboardKpis(data: OperationsDashboard): DashboardKpis {
  return {
    activeRoutes: data.fleet.activeRoutesCount ?? data.fleet.activeRoutes.length,
    unassignedRoutes: data.fleet.unassignedRoutesCount ?? null,
    unassignedRouteList: data.fleet.unassignedRoutes ?? [],
    openIncidents: data.incidents.openIncidentsCount ?? data.incidents.openIncidents.length,
  };
}
