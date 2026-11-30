import { AlertCircle, ClipboardList, RefreshCw, Route, Truck, UserX, Users, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button, Card, DataBoundary, EmptyState, EntityLink, KpiCard, KpiGrid, PageHeader, Skeleton, StatusBadge } from '@/components/ui';
import { TERMS, incidentTypeLabel } from '@/lib/domain/glossary';
import { formatDateTime, formatMoney, formatNumber, formatWeight } from '@/lib/format';
import { notMeasured, value, type Measured } from '@/lib/measured';
import { queryView } from '@/lib/queryView';
import { isFleetId, useUrlDetail } from '@/lib/urlState';
import { STATUS_TONES, type Tone } from '@/lib/tokens';
import { cn } from '@/utils';
import { DashboardStatusChart, RouteOverviewPanel, VehicleHealthPanel } from '../components';
import { useDashboardOperations } from '../hooks';
import type { IncidentSummary, MaintenanceOrderSummary, OperationsDashboard, OrderSummary, RouteSummary } from '../types';
import { MISSING_COUNT_REASON, dashboardKpis, type DashboardKpiKey, type DashboardKpis } from '../utils/dashboardKpis';
import { assignedLabel, maintenanceTitle, orderPlace } from '../utils/summaryLabels';
import { STATUS_ORDER } from '../utils/statusChart';

const OPEN_MAINTENANCE_EMPTY = 'No hay trabajos de mantenimiento abiertos.';

/** Secciones que el BFF degrada por separado, con el nombre que lee el gestor. */
const SECTION_LABELS: Record<string, string> = {
  fleet: 'Flota (vehículos, conductores y rutas)',
  deliveries: 'Órdenes',
  incidents: 'Incidentes',
  maintenance: 'Mantenimiento',
};

/** Una entrada por sección, con los motivos de la misma sección ya juntos. */
const degradedOf = (data: OperationsDashboard) =>
  Object.entries(dashboardKpis(data).unavailableSections).map(([section, reason]) => ({ section, reason }));

/**
 * Ancho mínimo de cada KPI: 4 + 3 a 1280 y a 1440 px, y los 7 en una fila a 1920. Con 11 rem
 * quedaban 5 + 2 y 6 + 1; ningún título se recorta en ningún caso (U19).
 */
const KPI_MIN_WIDTH = '13.25rem';

/** Lo que falta hacer: con 0, "Nada pendiente". */
const pendingTone = (n: number): Tone => (n > 0 ? 'warning' : 'ok');

/** Un conteo del BFF como `Measured`: null es desconocido, con su motivo; nunca 0 (R5.3). */
function measuredKpi(kpis: DashboardKpis, key: DashboardKpiKey): Measured<number> {
  const count = kpis[key];
  return count === null ? notMeasured(kpis.reasons[key] ?? MISSING_COUNT_REASON) : value(count);
}

const totalOf = (count: number | null, noun: string) => `${count === null ? '—' : formatNumber(count)} ${noun}`;

/** Cada KPI enlaza a su lista, filtrada cuando la lista tiene ese filtro (R6.2, R10). */
function KpiRow({ kpis }: { kpis: DashboardKpis }) {
  return (
    <KpiGrid minItemWidth={KPI_MIN_WIDTH}>
      <KpiCard id="vehicles" title="Vehículos" value={measuredKpi(kpis, 'totalVehicles')} detail="Unidades registradas" icon={Truck} href="/vehicles" />
      <KpiCard id="drivers" title="Conductores" value={measuredKpi(kpis, 'totalDrivers')} detail="Conductores registrados" icon={Users} href="/drivers" />
      <KpiCard
        id="active-routes"
        title="Rutas activas"
        value={measuredKpi(kpis, 'activeRoutes')}
        tone="info"
        detail={totalOf(kpis.totalRoutes, 'rutas en total')}
        icon={Route}
        href="/routes?status=IN_PROGRESS"
      />
      {/* Rutas todavía no filtra "sin asignar": enlaza a la lista completa. */}
      <KpiCard
        id="unassigned-routes"
        title="Rutas sin asignar"
        value={measuredKpi(kpis, 'unassignedRoutes')}
        tone={pendingTone}
        detail="Sin conductor o sin vehículo"
        icon={UserX}
        href="/routes"
      />
      <KpiCard id="orders" title="Órdenes" value={measuredKpi(kpis, 'totalOrders')} detail="Órdenes registradas" icon={ClipboardList} href="/orders" />
      {/* Incidentes abre por defecto los activos: abiertos, escalados y en curso. */}
      <KpiCard
        id="open-incidents"
        title="Incidentes abiertos"
        value={measuredKpi(kpis, 'openIncidents')}
        tone={pendingTone}
        detail={totalOf(kpis.totalIncidents, 'incidentes en total')}
        icon={AlertCircle}
        href="/incidents"
      />
      <KpiCard
        id="open-maintenance"
        title="Mantenimiento abierto"
        value={measuredKpi(kpis, 'openMaintenance')}
        detail="Trabajos abiertos, programados o en curso"
        icon={Wrench}
        href="/maintenance"
      />
    </KpiGrid>
  );
}

/** Misma geometría que el dashboard cargado, bajo la cabecera: 7 KPI y 5 gráficas. */
export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <KpiGrid minItemWidth={KPI_MIN_WIDTH}>
        {Array.from({ length: 7 }).map((_, index) => (
          <Skeleton key={index} className="h-32" />
        ))}
      </KpiGrid>
      <div className="grid gap-4 xl:grid-cols-2">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-72" />
        ))}
      </div>
    </div>
  );
}

type ListState = {
  /** Mensaje cuando el dato es real y no hay registros. */
  emptyMessage: string;
  /** Una lista de pendientes vacía es una buena noticia ("clear"); una de registros, un vacío. */
  pending?: boolean;
  /** Motivo cuando la seccion esta degradada: entonces la lista no esta vacia, es desconocida. */
  unavailableReason?: string | null;
};

function SectionCard({
  title,
  children,
  count,
  emptyMessage,
  pending = false,
  unavailableReason,
}: ListState & {
  title: string;
  children: ReactNode;
  count: number;
}) {
  return (
    <Card className="p-4">
      <h2 className="mb-4 text-sm font-semibold text-text">{title}</h2>
      {unavailableReason ? (
        <EmptyState variant="unavailable" compact reason={unavailableReason} />
      ) : count === 0 ? (
        <EmptyState variant={pending ? 'clear' : 'no-data'} compact title={emptyMessage} />
      ) : (
        <div className="divide-y divide-border">{children}</div>
      )}
    </Card>
  );
}

function RoutesList({
  title,
  routes,
  onSelectRoute,
  ...state
}: ListState & {
  title: string;
  routes: RouteSummary[];
  onSelectRoute: (routeId: number) => void;
}) {
  return (
    <SectionCard title={title} count={routes.length} {...state}>
      {routes.map((route) => (
        <button
          key={route.id}
          type="button"
          className="flex w-full gap-3 py-3 text-left transition-colors first:pt-0 last:pb-0 hover:bg-canvas"
          onClick={() => onSelectRoute(route.id)}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-status-info-bg text-status-info-fg">
            <Route className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-text">{route.title ?? `Ruta ${route.id}`}</p>
              <StatusBadge domain="route.status" value={route.status} size="sm" />
            </div>
            <p className="mt-1 text-sm text-text-muted">
              {assignedLabel('vehicle', route.vehicleId)} · {assignedLabel('driver', route.driverId)} ·{' '}
              {route.finishedOrderIds.length}/{route.orderIds.length} órdenes finalizadas
            </p>
          </div>
        </button>
      ))}
    </SectionCard>
  );
}

function RecentOrdersList({ orders, unavailableReason }: { orders: OrderSummary[]; unavailableReason?: string }) {
  return (
    <SectionCard title="Órdenes recientes" count={orders.length} emptyMessage="No hay órdenes registradas." unavailableReason={unavailableReason}>
      {orders.map((order) => (
        <div key={order.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-subtle text-brand">
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-text">
                <EntityLink kind="order" id={order.id} label={`Orden ${order.id}`} />
              </p>
              <StatusBadge domain="order.status" value={order.status} size="sm" />
            </div>
            <p className="mt-1 text-sm text-text-muted">
              {orderPlace(order)} · {order.weightKg == null ? 'Sin peso registrado' : formatWeight(order.weightKg)}
            </p>
          </div>
        </div>
      ))}
    </SectionCard>
  );
}

function OpenIncidentsList({ incidents, unavailableReason }: { incidents: IncidentSummary[]; unavailableReason?: string }) {
  return (
    <SectionCard title="Incidentes abiertos" count={incidents.length} emptyMessage="No hay incidentes abiertos." pending unavailableReason={unavailableReason}>
      {incidents.map((incident) => (
        <div key={incident.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-status-critical-bg text-status-critical-fg">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-text">
                <EntityLink kind="incident" id={incident.incidentId} label={incident.type ? incidentTypeLabel(incident.type) : `Incidente ${incident.id}`} />
              </p>
              <StatusBadge domain="incident.severity" value={incident.severity} size="sm" />
              <StatusBadge domain="incident.status" value={incident.status} size="sm" />
            </div>
            <p className="mt-1 text-sm text-text-muted">
              Reportado el {formatDateTime(incident.reportedAt)} ·{' '}
              {incident.responsibleUserId == null ? TERMS.responsible.none : `Responsable ${incident.responsibleUserId}`}
            </p>
          </div>
        </div>
      ))}
    </SectionCard>
  );
}

function OpenMaintenanceList({ orders, unavailableReason }: { orders: MaintenanceOrderSummary[]; unavailableReason?: string }) {
  return (
    <SectionCard title="Mantenimiento abierto" count={orders.length} emptyMessage={OPEN_MAINTENANCE_EMPTY} pending unavailableReason={unavailableReason}>
      {orders.map((order) => (
        <div key={order.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-status-warning-bg text-status-warning-fg">
            <Wrench className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-text">
                <EntityLink kind="maintenanceOrder" id={order.id} label={maintenanceTitle(order)} />
              </p>
              <StatusBadge domain="maintenance.status" value={order.status} size="sm" />
              <StatusBadge domain="maintenance.priority" value={order.priority} size="sm" />
            </div>
            <p className="mt-1 text-sm text-text-muted">
              {order.vehicleId == null ? assignedLabel('vehicle', null) : (
                <EntityLink kind="vehicle" id={order.vehicleId} label={assignedLabel('vehicle', order.vehicleId)} />
              )}{' '}
              · {assignedLabel('technician', order.technicianId)} ·{' '}
              {order.totalCostAmount == null ? 'Sin costo registrado' : formatMoney(order.totalCostAmount, order.totalCostCurrency ?? 'PEN')}
            </p>
          </div>
        </div>
      ))}
    </SectionCard>
  );
}

function DashboardContent({ data, onSelectRoute }: { data: OperationsDashboard; onSelectRoute: (routeId: number) => void }) {
  const kpis = dashboardKpis(data);
  const { reasons, unavailableSections: sections } = kpis;
  return (
    <>
      <KpiRow kpis={kpis} />

      <div className="grid gap-4 xl:grid-cols-2">
        <DashboardStatusChart title="Vehículos por estado" domain="vehicle.status" data={data.fleet.vehiclesByStatus} order={STATUS_ORDER.vehicles} unavailableReason={sections.fleet} emptyMessage="No hay vehículos registrados." />
        <DashboardStatusChart title="Rutas por estado" domain="route.status" data={data.fleet.routesByStatus} order={STATUS_ORDER.routes} unavailableReason={sections.fleet} emptyMessage="No hay rutas registradas." color={STATUS_TONES.info.fill} />
        <DashboardStatusChart title="Órdenes por estado" domain="order.status" data={data.deliveries.ordersByStatus} order={STATUS_ORDER.orders} unavailableReason={sections.deliveries} emptyMessage="No hay órdenes registradas." />
        <DashboardStatusChart title="Incidentes por severidad" domain="incident.severity" data={data.incidents.incidentsBySeverity} order={STATUS_ORDER.incidentSeverity} unavailableReason={sections.incidents} emptyMessage="No hay incidentes registrados." colorByTone />
        <DashboardStatusChart title="Mantenimiento por estado" domain="maintenance.status" data={data.maintenance.ordersByStatus} order={STATUS_ORDER.openMaintenance} unavailableReason={sections.maintenance} emptyMessage={OPEN_MAINTENANCE_EMPTY} pending color={STATUS_TONES.warning.fill} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <RoutesList title="Rutas activas" routes={data.fleet.activeRoutes} onSelectRoute={onSelectRoute} emptyMessage="No hay rutas en curso." unavailableReason={sections.fleet} />
        <RoutesList title="Rutas sin asignar" routes={kpis.unassignedRouteList} onSelectRoute={onSelectRoute} emptyMessage="No hay rutas sin asignar." pending unavailableReason={reasons.unassignedRoutes} />
        <RecentOrdersList orders={data.deliveries.recentOrders} unavailableReason={sections.deliveries} />
        <OpenIncidentsList incidents={data.incidents.openIncidents} unavailableReason={sections.incidents} />
        <OpenMaintenanceList orders={data.maintenance.openOrders} unavailableReason={sections.maintenance} />
      </div>
    </>
  );
}

/**
 * Sin red o con un 503 el dashboard dice "No disponible" con Reintentar; si ya tenía datos, los
 * conserva con el aviso "No se pudo actualizar" en lugar de seguir mostrando "Generado…" como si
 * fueran actuales (U02). Una sección caída se avisa arriba y sus cifras salen "No disponible".
 */
export function DashboardPage() {
  const dashboardQuery = useDashboardOperations();
  // El detalle va en la URL (R10): recargar o compartir lo conserva y "Atrás" lo cierra. La salud
  // del vehículo se abre desde la ruta: al cerrarla se vuelve a la ruta.
  const routeDetail = useUrlDetail('routeId');
  const vehicleDetail = useUrlDetail('vehicleId');
  const routeId = isFleetId(routeDetail.id) ? Number(routeDetail.id) : null;
  const vehicleId = isFleetId(vehicleDetail.id) ? Number(vehicleDetail.id) : null;
  const view = queryView(dashboardQuery, { isEmpty: () => false, degraded: degradedOf });
  const data = dashboardQuery.data;
  const refetch = () => void dashboardQuery.refetch();

  const selectRoute = (id: number) => routeDetail.open(String(id));

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Dashboard operacional"
        meta={data ? `Generado ${formatDateTime(data.generatedAt)}${dashboardQuery.isFetching ? ' · Actualizando…' : ''}` : undefined}
        actions={
          <Button variant="secondary" onClick={refetch} disabled={dashboardQuery.isFetching} className="w-full md:w-auto">
            <RefreshCw className={cn('h-4 w-4', dashboardQuery.isFetching && 'animate-spin')} aria-hidden="true" />
            Refrescar
          </Button>
        }
      />

      <DataBoundary
        view={view}
        what="los datos del dashboard"
        skeleton={<DashboardSkeleton />}
        empty={null}
        onRetry={refetch}
        sectionLabels={SECTION_LABELS}
        className="gap-6"
      >
        {(current) => <DashboardContent data={current} onSelectRoute={selectRoute} />}
      </DataBoundary>

      {vehicleId !== null ? (
        <VehicleHealthPanel key={vehicleId} vehicleId={vehicleId} onClose={vehicleDetail.close} />
      ) : routeId !== null ? (
        <RouteOverviewPanel key={routeId} routeId={routeId} onClose={routeDetail.close} onOpenVehicle={(id) => vehicleDetail.open(String(id))} />
      ) : null}
    </section>
  );
}
