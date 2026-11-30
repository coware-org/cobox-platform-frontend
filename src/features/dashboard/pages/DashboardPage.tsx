import { AlertCircle, ClipboardList, RefreshCw, Route, Truck, UserX, Users, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Button, Card, DataBoundary, EmptyState, KpiCard, KpiGrid, PageHeader, Skeleton } from '@/components/ui';
import { formatDateTime, formatNumber } from '@/lib/format';
import { notMeasured, value, type Measured } from '@/lib/measured';
import { queryView } from '@/lib/queryView';
import type { Tone } from '@/lib/tokens';
import { cn } from '@/utils';
import { DashboardStatusBadge, DashboardStatusChart, RouteOverviewPanel, VehicleHealthPanel } from '../components';
import { useDashboardOperations } from '../hooks';
import type { IncidentSummary, MaintenanceOrderSummary, OperationsDashboard, OrderSummary, RouteSummary } from '../types';
import { MISSING_COUNT_REASON, dashboardKpis, type DashboardKpiKey, type DashboardKpis } from '../utils/dashboardKpis';
import { formatCurrency, formatWeight } from '../utils/formatters';
import { STATUS_ORDER } from '../utils/statusChart';

// Barras por severidad con los mismos tonos que SeverityBadge (todos >= 3:1 sobre blanco).
const SEVERITY_COLORS: Record<string, string> = {
  CRITICAL: '#8200DB',
  HIGH: '#C10007',
  MEDIUM: '#BB4D00',
  LOW: '#62748E',
};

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
      <h2 className="mb-4 text-sm font-semibold text-slate-950">{title}</h2>
      {unavailableReason ? (
        <EmptyState variant="unavailable" compact reason={unavailableReason} />
      ) : count === 0 ? (
        <EmptyState variant={pending ? 'clear' : 'no-data'} compact title={emptyMessage} />
      ) : (
        <div className="divide-y divide-slate-100">{children}</div>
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
          className="flex w-full gap-3 py-3 text-left transition-colors first:pt-0 last:pb-0 hover:bg-slate-50"
          onClick={() => onSelectRoute(route.id)}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
            <Route className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-slate-950">{route.title ?? `Ruta #${route.id}`}</p>
              <DashboardStatusBadge value={route.status} />
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Vehiculo #{route.vehicleId ?? '-'} · Conductor #{route.driverId ?? '-'} ·{' '}
              {route.finishedOrderIds.length}/{route.orderIds.length} ordenes finalizadas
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
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-[#0F766E]">
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-slate-950">Orden #{order.id}</p>
              <DashboardStatusBadge value={order.status} />
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {order.city ?? 'Ciudad no registrada'}, {order.country ?? 'Pais no registrado'} ·{' '}
              {formatWeight(order.weightKg)}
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
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-700">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-slate-950">{incident.type ?? `Incidente #${incident.id}`}</p>
              <DashboardStatusBadge value={incident.status} />
              <DashboardStatusBadge value={incident.severity} />
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Reportado {formatDateTime(incident.reportedAt)} · Responsable #{incident.responsibleUserId ?? '-'}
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
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
            <Wrench className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-slate-950">{order.maintenanceType ?? `Orden #${order.id}`}</p>
              <DashboardStatusBadge value={order.status} />
              <DashboardStatusBadge value={order.priority} />
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Vehiculo #{order.vehicleId ?? '-'} · Tecnico #{order.technicianId ?? '-'} ·{' '}
              {formatCurrency(order.totalCostAmount, order.totalCostCurrency)}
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
        <DashboardStatusChart title="Vehículos por estado" data={data.fleet.vehiclesByStatus} order={STATUS_ORDER.vehicles} unavailableReason={sections.fleet} emptyMessage="No hay vehículos registrados." />
        <DashboardStatusChart title="Rutas por estado" data={data.fleet.routesByStatus} order={STATUS_ORDER.routes} unavailableReason={sections.fleet} emptyMessage="No hay rutas registradas." color="#2563EB" />
        <DashboardStatusChart title="Órdenes por estado" data={data.deliveries.ordersByStatus} order={STATUS_ORDER.orders} unavailableReason={sections.deliveries} emptyMessage="No hay órdenes registradas." />
        <DashboardStatusChart title="Incidentes por severidad" data={data.incidents.incidentsBySeverity} order={STATUS_ORDER.incidentSeverity} unavailableReason={sections.incidents} emptyMessage="No hay incidentes registrados." colors={SEVERITY_COLORS} />
        <DashboardStatusChart title="Mantenimiento por estado" data={data.maintenance.ordersByStatus} order={STATUS_ORDER.openMaintenance} unavailableReason={sections.maintenance} emptyMessage={OPEN_MAINTENANCE_EMPTY} pending color="#BB4D00" />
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
  const [selectedRouteId, setSelectedRouteId] = useState<number>();
  const [selectedVehicleId, setSelectedVehicleId] = useState<number>();
  const view = queryView(dashboardQuery, { isEmpty: () => false, degraded: degradedOf });
  const data = dashboardQuery.data;
  const refetch = () => void dashboardQuery.refetch();

  const closeDetailsPanel = () => {
    setSelectedRouteId(undefined);
    setSelectedVehicleId(undefined);
  };

  const selectRoute = (routeId: number) => {
    setSelectedRouteId(routeId);
    setSelectedVehicleId(undefined);
  };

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

      {selectedRouteId !== undefined && selectedVehicleId === undefined ? (
        <RouteOverviewPanel routeId={selectedRouteId} onClose={closeDetailsPanel} onOpenVehicle={setSelectedVehicleId} />
      ) : null}

      {selectedVehicleId !== undefined ? <VehicleHealthPanel vehicleId={selectedVehicleId} onClose={closeDetailsPanel} /> : null}
    </section>
  );
}
