import { useState } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import {
  Button, DataTable, EmptyState, EntityLink, KpiCard, KpiGrid, PageHeader, Select, StatusBadge, useToast,
} from '@/components/ui';
import { UrlSearchInput } from '@/components/ui/url-search-input';
import { useCoboxRoles } from '@/app/auth';
import { RouteAssignmentDialog } from '@/features/routes/components';
import { useAssignRoutePlan } from '@/features/routes/hooks';
import type { RouteAssignmentSelection } from '@/features/routes/services';
import { useDrivers } from '@/features/drivers/hooks';
import { useVehicles } from '@/features/vehicles/hooks';
import { searchKey } from '@/lib/domain/entities';
import { statusSpec } from '@/lib/domain/statuses';
import { formatDateTime, formatWeight } from '@/lib/format';
import { mapView, measuredFrom, queryView } from '@/lib/queryView';
import { enumValue, int, isFleetId, sort, text, useUrlDetail, useUrlState } from '@/lib/urlState';
import { parseApiDate } from '@/utils/dates';
import { apiErrorMessage } from '@/utils/apiError';
import { CompleteOrderDialog, OrderDrawer, OrderFormDialog } from '../components';
import {
  useClients, useCreateOrder, useMarkOrderCompleted, useMarkOrderInTransit, useMarkOrderReady, useOrders,
} from '../hooks';
import {
  ORDER_STATUS_FILTERS, ROUTES_SECTION, orderCounts, orderLabel, orderMatches, routesUnavailable, withRoutes,
} from '../model/orderList';
import { orderDetailActions } from '../services/orderActions';
import type { CreateOrderPayload, MarkAsCompletedPayload, Order } from '../types';

const ORDERS_URL = {
  q: text(),
  status: enumValue(ORDER_STATUS_FILTERS, { default: 'all' }),
  // La más reciente primero: por id salían primero las entregadas de ayer (U26).
  sort: sort(['id', 'createdAt', 'route', 'weight', 'status'], { default: 'createdAt:desc' }),
  page: int({ default: 1, min: 1 }),
  size: int({ default: 20, min: 1, max: 100 }),
};
const PAGE_SIZES = [10, 20, 50] as const;
const column = createColumnHelper<Order>();

const statusHref = (status: string) => `/orders?status=${status}`;

function orderColumns(openDetail: (id: string) => void, noRoutes: boolean) {
  return [
    column.accessor((order) => Number(order.id), {
      id: 'id',
      header: 'Orden',
      cell: ({ row }) => (
        <div className="wrap-anywhere">
          <EntityLink kind="order" id={row.original.id} label={row.original.addressLine} onOpen={openDetail} />
          <span className="block text-xs text-text-muted">
            {[orderLabel(row.original), row.original.city].filter(Boolean).join(' · ')}
          </span>
        </div>
      ),
      meta: { grow: true, minWidth: '11rem' },
    }),
    column.accessor((order) => order.assignment.routeTitle ?? undefined, {
      id: 'route',
      header: 'Ruta',
      cell: ({ row }) => {
        const { routeId, routeTitle } = row.original.assignment;
        if (noRoutes) return <span className="text-text-muted">No disponible</span>;
        if (!routeId) return <span className="text-text-muted">Sin ruta</span>;
        return <EntityLink kind="route" id={routeId} label={routeTitle} className="block wrap-anywhere" />;
      },
      sortUndefined: 'last',
      meta: { minWidth: '9rem' },
    }),
    column.display({
      id: 'driver',
      header: 'Conductor',
      cell: ({ row }) => (row.original.assignment.driverId
        ? <EntityLink kind="driver" id={row.original.assignment.driverId} className="block wrap-anywhere" />
        : <span className="text-text-muted">—</span>),
      meta: { priority: 2, minWidth: '9rem' },
    }),
    column.display({
      id: 'vehicle',
      header: 'Vehículo',
      cell: ({ row }) => (row.original.assignment.vehicleId
        ? <EntityLink kind="vehicle" id={row.original.assignment.vehicleId} />
        : <span className="text-text-muted">—</span>),
      meta: { priority: 3, minWidth: '6rem' },
    }),
    column.accessor('weightKg', {
      id: 'weight',
      header: 'Peso',
      cell: ({ getValue }) => <span className="whitespace-nowrap tabular-nums">{formatWeight(getValue())}</span>,
      meta: { priority: 3, align: 'end', minWidth: '5rem' },
    }),
    column.accessor((order) => statusSpec('order.status', order.status).order, {
      id: 'status',
      header: 'Estado',
      cell: ({ row }) => <StatusBadge domain="order.status" value={row.original.status} size="sm" />,
      meta: { minWidth: '9.5rem' },
    }),
    column.accessor((order) => parseApiDate(order.createdAt)?.getTime(), {
      id: 'createdAt',
      header: 'Registrada',
      cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.createdAt)}</span>,
      sortingFn: 'basic',
      sortUndefined: 'last',
      meta: { priority: 2, minWidth: '9rem' },
    }),
  ];
}

export function OrdersPage() {
  const [filters, setFilters] = useUrlState(ORDERS_URL);
  const detail = useUrlDetail('orderId');
  const orderId = isFleetId(detail.id) ? detail.id : null;
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [completeOrder, setCompleteOrder] = useState<Order | null>(null);
  const [assignOrder, setAssignOrder] = useState<Order | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState('');

  const { toast } = useToast();
  const { roles } = useCoboxRoles();
  const orders = useOrders();
  const clientsQuery = useClients(isCreateOpen);
  const driversQuery = useDrivers();
  const vehiclesQuery = useVehicles();

  const createOrderMutation = useCreateOrder();
  const markReadyMutation = useMarkOrderReady();
  const markInTransitMutation = useMarkOrderInTransit();
  const markCompletedMutation = useMarkOrderCompleted();
  const assignment = useAssignRoutePlan();

  // La lista viva ya cruza cada orden con su ruta, conductor y vehículo (`useOrders`).
  const view = withRoutes(mapView(queryView(orders.ordersQuery), () => orders.data), queryView(orders.routesQuery));
  const noRoutes = routesUnavailable(view);
  const term = searchKey(filters.q);
  const rowsView = mapView(view, (list) => list.filter((order) =>
    (filters.status === 'all' || order.status === filters.status) && orderMatches(order, term)));
  const counts = mapView(view, orderCounts);
  const routes = orders.routesQuery.data ?? [];
  const retry = () => void orders.refetch();

  const failed = (fallback: string) => (error: unknown) => toast({ title: apiErrorMessage(error, fallback), type: 'error' });

  const handleCreateOrder = (payload: CreateOrderPayload) => {
    createOrderMutation.mutate(payload, {
      onSuccess: () => {
        setIsCreateOpen(false);
        toast({ title: 'Orden creada correctamente', type: 'success' });
      },
      onError: failed('No se pudo crear la orden'),
    });
  };

  const handleMarkReady = (order: Order) => {
    markReadyMutation.mutate(order.id, {
      onSuccess: () => toast({ title: 'Orden lista para despacho', type: 'success' }),
      onError: failed('No se pudo actualizar el estado'),
    });
  };

  const handleMarkInTransit = (order: Order) => {
    markInTransitMutation.mutate(order.id, {
      onSuccess: () => toast({ title: 'Orden en tránsito', type: 'success' }),
      onError: failed('No se pudo iniciar el tránsito'),
    });
  };

  const handleCompleteSubmit = (evidence: MarkAsCompletedPayload) => {
    if (!completeOrder) return;
    markCompletedMutation.mutate(
      { orderId: completeOrder.id, payload: evidence },
      {
        onSuccess: () => {
          setCompleteOrder(null);
          toast({ title: 'Entrega registrada', type: 'success' });
        },
        onError: failed('No se pudo registrar la entrega'),
      },
    );
  };

  const openAssignRoute = (order: Order) => {
    setSelectedRouteId('');
    setAssignOrder(order);
  };

  // El diálogo entrega la selección completa; aquí solo se resuelve la ruta elegida y se delega
  // en el mismo plan que usa la pantalla de Rutas.
  const handleAssignRoute = (selection: RouteAssignmentSelection) => {
    if (!assignOrder) return;
    const targetRoute = routes.find((route) => route.id === selectedRouteId);
    if (!targetRoute) {
      toast({ title: 'Selecciona una ruta válida', type: 'error' });
      return;
    }
    void assignment.submit({ route: targetRoute, selection, orders: orders.data, title: targetRoute.title }).then((result) => {
      if (result.outcome === 'SUCCEEDED') {
        setAssignOrder(null);
        setSelectedRouteId('');
      }
    });
  };

  const assignmentWarnings = selectedRouteId ? (assignment.warningsByRoute[selectedRouteId] ?? []) : [];
  const assignmentFailure =
    selectedRouteId && assignment.lastFailure?.routeId === selectedRouteId ? assignment.lastFailure : null;

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Órdenes"
        description="Consulta el estado, la ruta y la trazabilidad de cada orden de entrega"
        actions={
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Crear orden
          </Button>
        }
      />

      <KpiGrid>
        <KpiCard id="total" title="Total" value={measuredFrom(counts, (data) => data.total)} />
        <KpiCard
          id="ready"
          title="Listas para despacho"
          value={measuredFrom(counts, (data) => data.ready)}
          tone="info"
          href={statusHref('READY_FOR_DISPATCH')}
        />
        <KpiCard
          id="in-transit"
          title="En tránsito"
          value={measuredFrom(counts, (data) => data.inTransit)}
          tone="info"
          href={statusHref('IN_TRANSIT')}
        />
        <KpiCard
          id="delivered"
          title="Entregadas"
          value={measuredFrom(counts, (data) => data.delivered)}
          tone="ok"
          href={statusHref('DELIVERED')}
        />
      </KpiGrid>

      <div className="flex flex-wrap gap-3">
        <UrlSearchInput
          label="Buscar órdenes"
          placeholder="Buscar por número, dirección o ruta"
          value={filters.q}
          onSearch={(q) => setFilters({ q })}
          className="w-full sm:w-80"
        />
        <Select
          aria-label="Filtrar órdenes por estado"
          value={filters.status}
          onChange={(event) => setFilters({ status: event.target.value as typeof filters.status })}
          className="w-full sm:w-auto"
        >
          {ORDER_STATUS_FILTERS.map((status) => (
            <option key={status} value={status}>
              {status === 'all' ? 'Todos los estados' : statusSpec('order.status', status).label}
            </option>
          ))}
        </Select>
      </div>

      <DataTable
        caption="Órdenes"
        what="las órdenes"
        view={rowsView}
        columns={orderColumns(detail.open, noRoutes)}
        getRowId={(order) => order.id}
        sort={{ value: filters.sort, onChange: (next) => setFilters({ sort: next }) }}
        pagination={{
          mode: 'client', pageIndex: filters.page - 1, pageSize: filters.size, pageSizeOptions: PAGE_SIZES,
          onChange: ({ pageIndex, pageSize }) => setFilters({ page: pageIndex + 1, size: pageSize }),
        }}
        onRowOpen={(order) => detail.open(order.id)}
        rowLabel={(order) => `Abrir ${orderLabel(order)}, ${order.addressLine}`}
        selectedRowId={orderId}
        empty={filters.q || filters.status !== 'all' ? (
          <EmptyState variant="filtered" action={{ onClick: () => setFilters({ q: '', status: 'all' }) }} />
        ) : <EmptyState variant="no-data" title="Sin órdenes registradas" />}
        sectionLabels={{ [ROUTES_SECTION]: 'Rutas' }}
        onRetry={retry}
        density="compact"
      />

      {orderId ? (
        <OrderDrawer
          key={orderId}
          orderId={orderId}
          view={view}
          actions={(order) => orderDetailActions(order.status, roles)}
          pending={{ ready: markReadyMutation.isPending, inTransit: markInTransitMutation.isPending }}
          onClose={detail.close}
          onAssignRoute={openAssignRoute}
          onMarkReady={handleMarkReady}
          onMarkInTransit={handleMarkInTransit}
          onComplete={setCompleteOrder}
          onRetry={retry}
        />
      ) : null}

      <OrderFormDialog
        open={isCreateOpen}
        isSubmitting={createOrderMutation.isPending}
        clients={clientsQuery.data ?? []}
        isClientsLoading={clientsQuery.isLoading}
        isClientsError={clientsQuery.isError}
        onRetryClients={() => void clientsQuery.refetch()}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleCreateOrder}
      />

      {completeOrder ? (
        <CompleteOrderDialog
          open
          assignedRouteId={completeOrder.assignment.routeId ?? undefined}
          routes={routes}
          isSubmitting={markCompletedMutation.isPending}
          onClose={() => setCompleteOrder(null)}
          onSubmit={handleCompleteSubmit}
        />
      ) : null}

      {assignOrder ? (
        <RouteAssignmentDialog
          open
          route={null}
          routes={routes}
          lockedOrderId={assignOrder.id}
          vehicles={vehiclesQuery.data ?? []}
          drivers={driversQuery.data ?? []}
          orders={orders.data}
          isSubmitting={assignment.isPending}
          isLoading={orders.routesQuery.isLoading || vehiclesQuery.isLoading || driversQuery.isLoading}
          warnings={assignmentWarnings}
          failure={assignmentFailure}
          appliedOrderIds={assignment.appliedOrderIds}
          onSelectedRouteChange={setSelectedRouteId}
          onSelectedVehicleChange={() => undefined}
          onSelectedDriverChange={() => undefined}
          onDismissWarnings={() => {
            if (selectedRouteId) assignment.dismissWarnings(selectedRouteId);
          }}
          onClose={() => setAssignOrder(null)}
          onSubmit={handleAssignRoute}
        />
      ) : null}
    </section>
  );
}
