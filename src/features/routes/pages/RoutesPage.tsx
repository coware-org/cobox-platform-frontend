import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button, DataBoundary, EmptyState, PageHeader, Select, Skeleton, useToast } from '@/components/ui';
import { UrlSearchInput } from '@/components/ui/url-search-input';
import { useDrivers } from '@/features/drivers';
import { useOrders } from '@/features/orders/hooks';
import { useVehicles } from '@/features/vehicles';
import { entityOptions, resolveEntityName, searchKey, type EntitySources } from '@/lib/domain/entities';
import { statusSpec } from '@/lib/domain/statuses';
import { useUsersDirectory } from '@/lib/domain/useEntityName';
import { mapView, queryView } from '@/lib/queryView';
import { isFleetId, text, useUrlDetail, useUrlState } from '@/lib/urlState';
import { cn } from '@/utils';
import { apiErrorMessage } from '@/utils/apiError';
import { CreateRouteDialog, RouteAssignmentDialog, RouteCard, RouteDrawer } from '../components';
import {
  useAddDeliveredOrderToRoute,
  useAssignRoutePlan,
  useCreateRoute,
  useMarkRouteInProgress,
  useRoutes,
} from '../hooks';
import {
  hasAttentionFilters,
  matchesAttention,
  matchesRouteStatus,
  NO_ATTENTION_FILTERS,
  ROUTE_ATTENTION_URL,
  ROUTE_STATUS_FILTERS,
  ROUTE_STATUS_PARAM,
  sortRoutes,
  type RouteAttentionFilters,
  type RouteStatusFilter,
} from '../model/attentionFilters';
import type { CreateRoutePayload, Route } from '../types';

const ROUTES_URL = {
  q: text(),
  status: ROUTE_STATUS_PARAM,
  driver: text(),
  vehicle: text(),
  ...ROUTE_ATTENTION_URL,
};

function statusFilterLabel(status: RouteStatusFilter): string {
  if (status === 'all') return 'Todos los estados';
  if (status === 'active') return 'Planificadas o en curso';
  return statusSpec('route.status', status).label;
}

/** Los filtros que solo llegan por enlace desde el dashboard de atención, con su texto. */
const ATTENTION_CHIPS: { key: keyof RouteAttentionFilters; label: string; active: (filters: RouteAttentionFilters) => boolean }[] = [
  { key: 'assignment', label: 'Sin conductor o vehículo', active: (filters) => filters.assignment === 'missing' },
  { key: 'departure', label: 'Salen en menos de 2 h', active: (filters) => filters.departure === 'next2h' },
  { key: 'late', label: 'Retrasadas', active: (filters) => filters.late },
  { key: 'conflict', label: 'Vehículo no disponible', active: (filters) => filters.conflict === 'vehicleUnavailable' },
];

/**
 * Un filtro de atención puesto (K1, K8 o K9 del dashboard): se ve mientras está y se quita con un
 * clic. Sin ellos, la barra de filtros no cambia.
 */
function AttentionChip({ id, label, onClear }: { id: string; label: string; onClear: () => void }) {
  return (
    <button
      type="button"
      data-filter={id}
      aria-pressed="true"
      onClick={onClear}
      title="Quitar el filtro"
      className={cn(
        'inline-flex h-10 items-center gap-1 rounded-full border border-brand bg-brand-subtle px-3 text-sm font-medium text-brand',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
      )}
    >
      {label}
      <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    </button>
  );
}

/** Nombre del conductor y placa del vehículo de la tarjeta, sin correos ni "#". */
function assignmentLabels(route: Route, sources: EntitySources) {
  return {
    driver: route.driverId ? resolveEntityName('driver', route.driverId, sources).name : 'Sin asignar',
    vehicle: route.vehicleId ? resolveEntityName('vehicle', route.vehicleId, sources).name : 'Sin asignar',
  };
}

export function RoutesPage() {
  const [filters, setFilters] = useUrlState(ROUTES_URL);
  const detail = useUrlDetail('routeId');
  const routeId = isFleetId(detail.id) ? detail.id : null;
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [assignmentRoute, setAssignmentRoute] = useState<Route | null>(null);

  const routesQuery = useRoutes();
  const driversQuery = useDrivers();
  const vehiclesQuery = useVehicles();
  const ordersQuery = useOrders();
  const users = useUsersDirectory(Boolean(driversQuery.data?.length)).data;

  const createRoute = useCreateRoute();
  const markInProgress = useMarkRouteInProgress();
  const addDeliveredOrder = useAddDeliveredOrderToRoute();
  const assignment = useAssignRoutePlan();
  const { toast } = useToast();

  const routes = routesQuery.data ?? [];
  const drivers = driversQuery.data ?? [];
  const vehicles = vehiclesQuery.data ?? [];
  const orders = ordersQuery.data;
  const sources: EntitySources = { drivers, vehicles, users };

  const term = searchKey(filters.q);
  const vehicleStatuses = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle.status]));
  const routesView = mapView(queryView(routesQuery), (list) => {
    // Los filtros de atención miden contra el instante en que se leyeron las rutas: el `asOf` de
    // la lista, como el de fleet al contar. Se mueve con cada refresco.
    const context = { now: routesQuery.dataUpdatedAt, vehicleStatus: (vehicleId: string) => vehicleStatuses.get(vehicleId) };
    return sortRoutes(list.filter((route) => {
      const labels = assignmentLabels(route, sources);
      const driver = route.driverId ? drivers.find(({ id }) => id === route.driverId) : undefined;
      const matchesSearch = !term || [route.id, route.title, labels.driver, labels.vehicle, driver?.email ?? '', driver?.licenceNumber ?? '']
        .some((field) => searchKey(field).includes(term));
      return matchesSearch
        && matchesRouteStatus(route.status, filters.status)
        && (!filters.driver || route.driverId === filters.driver)
        && (!filters.vehicle || route.vehicleId === filters.vehicle)
        && matchesAttention(route, filters, context);
    }), filters.sort);
  });
  // Sin los vehículos no se sabe qué ruta tiene el suyo en taller: "no disponible", nunca vacío.
  const vehiclesView = queryView(vehiclesQuery);
  const view = filters.conflict !== 'any' && vehiclesView.status !== 'ok' && vehiclesView.status !== 'empty'
    ? mapView(vehiclesView, (): Route[] => [])
    : routesView;
  const attentionFiltered = hasAttentionFilters(filters);
  const filtered = Boolean(filters.q || filters.driver || filters.vehicle || filters.status !== 'all' || attentionFiltered);

  // Crear la ruta y configurarla son pasos separados, pero una ruta vacía no sirve: en cuanto el
  // backend la devuelve se abre la asignación para dejarla lista sin cambiar de pantalla.
  const handleCreateRoute = (payload: CreateRoutePayload) => {
    createRoute.mutate(payload, {
      onSuccess: (createdRoute) => {
        setIsCreateOpen(false);
        toast({ title: 'Ruta creada correctamente', type: 'success' });
        setAssignmentRoute(createdRoute);
      },
      onError: (error) => toast({ title: apiErrorMessage(error, 'No se pudo crear la ruta'), type: 'error' }),
    });
  };

  const handleStartRoute = (id: string) => {
    markInProgress.mutate(id, {
      onSuccess: () => toast({ title: 'Ruta iniciada correctamente', type: 'success' }),
      onError: (error) => toast({ title: apiErrorMessage(error, 'No se pudo iniciar la ruta'), type: 'error' }),
    });
  };

  const handleMarkOrderDelivered = (id: string, orderId: string) => {
    addDeliveredOrder.mutate(
      { routeId: id, payload: { orderId } },
      {
        onSuccess: () => toast({ title: 'Orden registrada como entregada', type: 'success' }),
        onError: (error) => toast({ title: apiErrorMessage(error, 'No se pudo registrar la orden entregada'), type: 'error' }),
      },
    );
  };

  const handleSubmitAssignment = (selection: Parameters<typeof assignment.submit>[0]['selection']) => {
    if (!assignmentRoute) return;
    void assignment
      .submit({ route: assignmentRoute, selection, orders, title: assignmentRoute.title })
      .then((result) => {
        if (result.outcome === 'SUCCEEDED') setAssignmentRoute(null);
      });
  };

  const routeWarnings = assignmentRoute ? (assignment.warningsByRoute[assignmentRoute.id] ?? []) : [];
  const routeFailure = assignmentRoute && assignment.lastFailure?.routeId === assignmentRoute.id ? assignment.lastFailure : null;
  const isAssignmentsLoading = ordersQuery.isLoading || driversQuery.isLoading || vehiclesQuery.isLoading;

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Rutas"
        description="Consulta las rutas, sus asignaciones y el avance de las entregas"
        actions={
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Crear ruta
          </Button>
        }
      />

      <div className="flex flex-wrap gap-3">
        <UrlSearchInput
          label="Buscar rutas"
          placeholder="Buscar ruta, conductor o vehículo"
          value={filters.q}
          onSearch={(q) => setFilters({ q })}
          className="w-full sm:w-80"
        />
        <Select
          aria-label="Filtrar rutas por conductor"
          value={filters.driver}
          onChange={(event) => setFilters({ driver: event.target.value })}
          className="w-full sm:w-auto"
        >
          <option value="">Todos los conductores</option>
          {entityOptions('driver', sources).map((option) => (
            <option key={option.id} value={option.id}>{option.name}</option>
          ))}
        </Select>
        <Select
          aria-label="Filtrar rutas por vehículo"
          value={filters.vehicle}
          onChange={(event) => setFilters({ vehicle: event.target.value })}
          className="w-full sm:w-auto"
        >
          <option value="">Todos los vehículos</option>
          {entityOptions('vehicle', sources).map((option) => (
            <option key={option.id} value={option.id}>{option.name}</option>
          ))}
        </Select>
        <Select
          aria-label="Filtrar rutas por estado"
          value={filters.status}
          onChange={(event) => setFilters({ status: event.target.value as typeof filters.status })}
          className="w-full sm:w-auto"
        >
          {ROUTE_STATUS_FILTERS.filter((status) => status !== 'active' || filters.status === 'active').map((status) => (
            <option key={status} value={status}>
              {statusFilterLabel(status)}
            </option>
          ))}
        </Select>
        {ATTENTION_CHIPS.filter((chip) => chip.active(filters)).map((chip) => (
          <AttentionChip
            key={chip.key}
            id={chip.key}
            label={chip.label}
            onClear={() => setFilters({ [chip.key]: NO_ATTENTION_FILTERS[chip.key] })}
          />
        ))}
      </div>

      <DataBoundary
        view={view}
        what="las rutas"
        skeleton={
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-72" />)}
          </div>
        }
        empty={filtered ? (
          <EmptyState
            variant="filtered"
            action={{ onClick: () => setFilters({ q: '', status: 'all', driver: '', vehicle: '', ...NO_ATTENTION_FILTERS }) }}
          />
        ) : <EmptyState variant="no-data" title="Sin rutas registradas" />}
        onRetry={() => void routesQuery.refetch()}
      >
        {(list) => (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((route) => {
              const labels = assignmentLabels(route, sources);
              return (
                <RouteCard
                  key={route.id}
                  route={route}
                  driverLabel={labels.driver}
                  vehicleLabel={labels.vehicle}
                  onAssign={setAssignmentRoute}
                  onViewDetails={detail.open}
                />
              );
            })}
          </div>
        )}
      </DataBoundary>

      <CreateRouteDialog
        open={isCreateOpen}
        isSubmitting={createRoute.isPending}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleCreateRoute}
      />

      <RouteAssignmentDialog
        open={assignmentRoute !== null}
        route={assignmentRoute}
        routes={routes}
        lockedOrderId={null}
        vehicles={vehicles}
        drivers={drivers}
        orders={orders}
        isSubmitting={assignment.isPending}
        isLoading={isAssignmentsLoading}
        warnings={routeWarnings}
        failure={routeFailure}
        appliedOrderIds={assignment.appliedOrderIds}
        onSelectedRouteChange={() => undefined}
        onSelectedVehicleChange={() => undefined}
        onSelectedDriverChange={() => undefined}
        onDismissWarnings={() => {
          if (assignmentRoute) assignment.dismissWarnings(assignmentRoute.id);
        }}
        onClose={() => setAssignmentRoute(null)}
        onSubmit={handleSubmitAssignment}
      />

      {routeId ? (
        <RouteDrawer
          key={routeId}
          routeId={routeId}
          isStarting={markInProgress.isPending}
          isMarkingDelivered={addDeliveredOrder.isPending}
          onClose={detail.close}
          onStartRoute={handleStartRoute}
          onMarkOrderDelivered={handleMarkOrderDelivered}
        />
      ) : null}
    </section>
  );
}
