import { useState } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { Plus, RefreshCw, Search } from 'lucide-react';
import {
  Button,
  DataTable,
  EmptyState,
  EntityLink,
  EntityName,
  Input,
  KpiCard,
  KpiGrid,
  PageHeader,
  Select,
  StatusBadge,
  useToast,
  type EmptyStateProps,
} from '@/components/ui';
import { TERMS } from '@/lib/domain/glossary';
import { statusSpec, type StatusDomain } from '@/lib/domain/statuses';
import { useEntityOptions } from '@/lib/domain/useEntityName';
import { formatDistance, formatMoney } from '@/lib/format';
import { mapView, measuredFrom, queryView, type QueryView } from '@/lib/queryView';
import { enumValue, int, text, useUrlDetail, useUrlState } from '@/lib/urlState';
import { cn } from '@/utils';
import { apiErrorMessage } from '@/lib/errors';
import {
  MaintenancePlanDialog,
  MaintenancePlansView,
  WorkOrderDialog,
  WorkOrderDrawer,
  type MaintenancePlanDialogType,
  type WorkOrderDialogType,
} from '../components';
import {
  useActivateMaintenanceSchedule,
  useCancelMaintenanceOrder,
  useCloseMaintenanceOrder,
  useCompleteMaintenanceOrder,
  useCreateMaintenanceOrder,
  useCreateMaintenanceSchedule,
  useDeactivateMaintenanceSchedule,
  useEvaluateMaintenanceSchedule,
  useMaintenanceOrderById,
  useMaintenanceOrders,
  useMaintenanceScheduleById,
  useReceiveParts,
  useRegisterCost,
  useRegisterJob,
  useRequestParts,
  useScheduleMaintenanceOrder,
  useStartMaintenanceOrder,
  useUpdateMaintenanceRules,
} from '../hooks';
import {
  compareByStatusOrder,
  filterWorkOrders,
  hasExtraFilters,
  LINK_ONLY_FILTERS,
  REASON_LABELS,
  TYPE_FILTERS,
  WORK_ORDER_PRIORITIES,
  WORK_ORDER_PRIORITY_PARAM,
  WORK_ORDER_SORT_PARAM,
  WORK_ORDER_STATUS_PARAM,
  WORK_ORDER_TYPES,
  workOrderCounts,
  type WorkOrderPriorityFilter,
  type WorkOrderStatusFilter,
  type WorkOrderTypeFilter,
} from '../model/workOrders';
import type { MaintenanceOrder } from '../types';
import { MaintenanceCatalogView } from '../components/MaintenanceCatalogView';

type OrderDialog = WorkOrderDialogType | null;
type ScheduleDialogType = MaintenancePlanDialogType | null;

const PAGE_SIZES = [10, 20, 50] as const;

/**
 * La vista de la lista en la URL (R10): por defecto todas, lo pendiente primero y, a igual estado,
 * la más urgente. La OT abierta va aparte, en `?maintenanceOrderId=` (`useUrlDetail`).
 */
const WORK_ORDERS_URL = {
  status: WORK_ORDER_STATUS_PARAM,
  type: enumValue(TYPE_FILTERS, { default: 'all' }),
  priority: WORK_ORDER_PRIORITY_PARAM,
  q: text(),
  sort: WORK_ORDER_SORT_PARAM,
  page: int({ default: 1, min: 1 }),
  size: int({ default: 20, min: 5, max: 100 }),
};

/** La pestaña y el plan consultado, también en la URL (R10). */
const VIEW_URL = {
  tab: enumValue(['orders', 'plans', 'catalog'], { default: 'orders' }),
  planId: int({ default: 0, min: 1 }),
};

const STATUS_LABELS: Record<WorkOrderStatusFilter, string> = {
  all: 'Todas',
  closed: 'Cerradas',
  OPEN: 'Abiertas',
  SCHEDULED: 'Programadas',
  IN_PROGRESS: 'En curso',
  COMPLETED: 'Completadas',
  CANCELLED: 'Canceladas',
  pending: 'Sin cerrar',
};

/** Etiquetas de un dominio del mapa de estados, para los `<select>`. */
function labelsOf<V extends string>(domain: StatusDomain, values: readonly V[]): Record<V, string> {
  return Object.fromEntries(values.map((value) => [value, statusSpec(domain, value).label])) as Record<V, string>;
}

const typeLabels = labelsOf('maintenance.type', WORK_ORDER_TYPES);
const priorityLabels = labelsOf('maintenance.priority', WORK_ORDER_PRIORITIES);

const listOptions = { isEmpty: (data: MaintenanceOrder[]) => data.length === 0 };

const columnHelper = createColumnHelper<MaintenanceOrder>();

/**
 * Columnas de la lista. Las de prioridad 1 caben a 1024 px; el técnico, el motivo y el odómetro
 * se ven desde unos 1600 px y siempre en el panel (`tests/ux-maintenance-closing.test.mjs`).
 */
const columns = [
  columnHelper.accessor('id', {
    header: TERMS.workOrder.short,
    cell: (info) => <span className="whitespace-nowrap font-medium">{`${TERMS.workOrder.short} ${info.getValue()}`}</span>,
    sortDescFirst: true,
    meta: { priority: 1, minWidth: '4.5rem' },
  }),
  columnHelper.accessor('vehicleId', {
    id: 'vehicle',
    header: TERMS.vehicle.one,
    cell: (info) => <EntityLink kind="vehicle" id={info.getValue()} className="block truncate" />,
    enableSorting: false,
    meta: { priority: 1, minWidth: '8rem', grow: true },
  }),
  columnHelper.accessor('maintenanceType', {
    id: 'type',
    header: 'Tipo',
    cell: (info) => <StatusBadge domain="maintenance.type" value={info.getValue()} size="sm" withIcon={false} />,
    enableSorting: false,
    meta: { priority: 1, minWidth: '7rem' },
  }),
  columnHelper.accessor('priority', {
    header: 'Prioridad',
    cell: (info) => <StatusBadge domain="maintenance.priority" value={info.getValue()} size="sm" />,
    sortingFn: (left, right) => compareByStatusOrder('maintenance.priority', left.original.priority, right.original.priority),
    sortDescFirst: true,
    meta: { priority: 1, minWidth: '6rem' },
  }),
  columnHelper.accessor('status', {
    header: 'Estado',
    cell: (info) => <StatusBadge domain="maintenance.status" value={info.getValue()} size="sm" />,
    sortingFn: (left, right) => compareByStatusOrder('maintenance.status', left.original.status, right.original.status),
    sortDescFirst: true,
    meta: { priority: 1, minWidth: '7.5rem' },
  }),
  columnHelper.accessor((order) => formatMoney(order.totalCostAmount, order.totalCostCurrency), {
    id: 'cost',
    header: 'Costo',
    cell: (info) => <span className="whitespace-nowrap">{info.getValue()}</span>,
    enableSorting: false,
    meta: { priority: 2, minWidth: '7rem', align: 'end' },
  }),
  columnHelper.accessor('technicianId', {
    id: 'technician',
    header: 'Técnico',
    cell: (info) =>
      info.getValue() ? (
        <EntityName kind="user" id={info.getValue()} className="block max-w-[9rem] truncate" />
      ) : (
        <span className="text-text-muted">Sin técnico</span>
      ),
    enableSorting: false,
    meta: { priority: 3, minWidth: '9rem' },
  }),
  columnHelper.accessor((order) => REASON_LABELS[order.reason] ?? order.reason, {
    id: 'reason',
    header: 'Motivo',
    cell: (info) => <span className="whitespace-nowrap">{info.getValue()}</span>,
    enableSorting: false,
    meta: { priority: 3, minWidth: '7rem' },
  }),
  columnHelper.accessor((order) => formatDistance(order.openingOdometer), {
    id: 'odometer',
    header: 'Odómetro inicial',
    cell: (info) => <span className="whitespace-nowrap">{info.getValue()}</span>,
    enableSorting: false,
    meta: { priority: 3, minWidth: '8rem', align: 'end' },
  }),
];

/** Lo que dice la lista vacía. */
function emptyFor(status: WorkOrderStatusFilter, filtered: boolean, clearFilters: () => void): EmptyStateProps {
  if (filtered) return { variant: 'filtered', action: { onClick: clearFilters } };
  if (status === 'all') {
    return { variant: 'no-data', title: 'Sin órdenes de trabajo aún', description: 'Crea la primera con "Crear OT".' };
  }
  return { variant: 'no-data', title: `Ninguna OT ${STATUS_LABELS[status].toLowerCase()}` };
}

/**
 * Búsqueda escrita en la URL. El borrador es local para poder teclear espacios (la URL los recorta)
 * y se reinicia si la URL cambia desde fuera (un KPI, "Limpiar filtros").
 */
function SearchBox({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const [draft, setDraft] = useState(value);
  const [synced, setSynced] = useState(value);
  if (value !== synced) {
    setSynced(value);
    if (value !== draft.trim()) setDraft(value);
  }
  return (
    <div className="relative w-full sm:w-64">
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
      <Input
        type="search"
        aria-label="Buscar órdenes de trabajo por placa, número, tipo o motivo"
        placeholder="Buscar por placa o número"
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          onChange(event.target.value);
        }}
        className="pl-9"
      />
    </div>
  );
}

function FilterSelect<V extends string>({
  id,
  label,
  value,
  labels,
  onChange,
}: {
  id: string;
  label: string;
  value: V;
  /** Las opciones en su orden, con su etiqueta. */
  labels: Record<V, string>;
  onChange: (next: V) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-sm font-medium text-text-muted">
        {label}
      </label>
      <Select id={id} value={value} onChange={(event) => onChange(event.target.value as V)} className="w-36">
        {(Object.keys(labels) as V[]).filter((option) => option === value || !LINK_ONLY_FILTERS.includes(option)).map((option) => (
          <option key={option} value={option}>
            {labels[option]}
          </option>
        ))}
      </Select>
    </div>
  );
}

const TYPE_FILTER_LABELS: Record<WorkOrderTypeFilter, string> = { all: 'Todos', ...typeLabels };
const PRIORITY_FILTER_LABELS: Record<WorkOrderPriorityFilter, string> = { all: 'Todas', ...priorityLabels, urgent: 'Crítica o alta' };

/**
 * Mantenimiento (ux-foundations PR 8, solo primitivas): las órdenes de trabajo (OT) y los planes de
 * mantenimiento. Los filtros, el orden, la página y la OT abierta viven en la URL. Sin red o con el
 * servicio caído, "No disponible", nunca 0 (U02). El modelo de la OT no cambia: es del paso 5.
 */
export function MaintenancePage() {
  const [{ tab, planId }, setView] = useUrlState(VIEW_URL);
  const [filters, setFilters] = useUrlState(WORK_ORDERS_URL);
  const detail = useUrlDetail('maintenanceOrderId');
  const [orderDialog, setOrderDialog] = useState<OrderDialog>(null);
  const [scheduleDialog, setScheduleDialog] = useState<ScheduleDialogType>(null);

  const { toast } = useToast();
  const ordersQuery = useMaintenanceOrders();
  const detailNumber = detail.id && /^\d+$/.test(detail.id) ? Number(detail.id) : 0;
  const detailId = Number.isSafeInteger(detailNumber) && detailNumber > 0 ? detailNumber : undefined;
  const orderDetailQuery = useMaintenanceOrderById(detailId);
  const planQuery = useMaintenanceScheduleById(planId || undefined);
  const vehicleOptions = useEntityOptions('vehicle');

  const createOrder = useCreateMaintenanceOrder();
  const scheduleOrder = useScheduleMaintenanceOrder();
  const startOrder = useStartMaintenanceOrder();
  const completeOrder = useCompleteMaintenanceOrder();
  const closeOrder = useCloseMaintenanceOrder();
  const cancelOrder = useCancelMaintenanceOrder();
  const registerJob = useRegisterJob();
  const requestParts = useRequestParts();
  const receiveParts = useReceiveParts();
  const registerCost = useRegisterCost();
  const createSchedule = useCreateMaintenanceSchedule();
  const activateSchedule = useActivateMaintenanceSchedule();
  const deactivateSchedule = useDeactivateMaintenanceSchedule();
  const evaluateSchedule = useEvaluateMaintenanceSchedule();
  const updateRules = useUpdateMaintenanceRules();

  const plates = new Map(vehicleOptions.options.map((option) => [option.id, option.name]));
  const vehicleName = (vehicleId: number) => plates.get(String(vehicleId)) ?? String(vehicleId);
  const view = queryView(ordersQuery, listOptions);
  const rowsView: QueryView<MaintenanceOrder[]> = mapView(view, (data) => filterWorkOrders(data, filters, vehicleName));
  const countsView = mapView(view, (data) => workOrderCounts(data), () => false);

  const selectedOrder =
    orderDetailQuery.data ?? (detailId ? ((ordersQuery.data ?? []).find((order) => order.id === detailId) ?? null) : null);
  const plan = planId ? (planQuery.data ?? null) : null;
  const filtered = hasExtraFilters(filters);
  const emptyProps = emptyFor(filters.status, filtered, () => setFilters({ type: 'all', priority: 'all', q: '' }));
  const orderMutationPending =
    createOrder.isPending || scheduleOrder.isPending || startOrder.isPending || completeOrder.isPending || closeOrder.isPending || cancelOrder.isPending ||
    registerJob.isPending || requestParts.isPending || receiveParts.isPending || registerCost.isPending;

  // Los mensajes del backend en inglés ("Cannot transition…") caen en el genérico (R9.4, U16).
  const handleError = (error: unknown, fallback: string) => toast({ title: apiErrorMessage(error, fallback), type: 'error' });

  /** Tras una acción, el diálogo se cierra y el panel sigue en la OT, ya actualizada. */
  const afterOrderMutation = (title: string) => ({
    onSuccess: () => {
      setOrderDialog(null);
      toast({ title, type: 'success' });
    },
  });

  const planMutationPending =
    createSchedule.isPending || updateRules.isPending || activateSchedule.isPending || deactivateSchedule.isPending || evaluateSchedule.isPending;

  const handlePlanMutation = (
    mutation: { mutate: (id: number, options: { onSuccess: () => void; onError: (error: unknown) => void }) => void },
    successTitle: string,
  ) => {
    if (!plan) return;
    mutation.mutate(plan.id, {
      onSuccess: () => toast({ title: successTitle, type: 'success' }),
      onError: (error) => handleError(error, 'No se pudo actualizar el plan'),
    });
  };

  const statusKpi = (id: string, title: string, pick: (counts: ReturnType<typeof workOrderCounts>) => number, href: string, tone: 'warning' | 'info' | 'neutral') => (
    <KpiCard
      id={id}
      title={title}
      value={measuredFrom(countsView, pick)}
      tone={(n) => (n > 0 ? tone : 'neutral')}
      href={href}
    />
  );

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Mantenimiento"
        description="Órdenes de trabajo (OT) del taller y planes de mantenimiento de la flota"
        actions={
          <div role="tablist" aria-label="Vista" className="flex flex-wrap gap-1 rounded-lg border border-border bg-surface p-1">
            <Button role="tab" aria-selected={tab === 'orders'} variant={tab === 'orders' ? 'primary' : 'ghost'} onClick={() => setView({ tab: 'orders' })}>
              {TERMS.workOrder.many}
            </Button>
            <Button role="tab" aria-selected={tab === 'plans'} variant={tab === 'plans' ? 'primary' : 'ghost'} onClick={() => setView({ tab: 'plans' })}>
              {TERMS.maintenancePlan.many}
            </Button>
            <Button role="tab" aria-selected={tab === 'catalog'} variant={tab === 'catalog' ? 'primary' : 'ghost'} onClick={() => setView({ tab: 'catalog' })}>
              Catálogo
            </Button>
          </div>
        }
      />

      {tab === 'orders' ? (
        <>
          <KpiGrid>
            <KpiCard id="total" title="Total" value={measuredFrom(countsView, (data) => data.total)} tone="neutral" href="/maintenance" />
            {statusKpi('open', 'Abiertas', (data) => data.open, '/maintenance?status=OPEN', 'warning')}
            {statusKpi('scheduled', 'Programadas', (data) => data.scheduled, '/maintenance?status=SCHEDULED', 'info')}
            {statusKpi('in-progress', 'En curso', (data) => data.inProgress, '/maintenance?status=IN_PROGRESS', 'info')}
            <KpiCard
              id="closed"
              title="Cerradas"
              value={measuredFrom(countsView, (data) => data.closed)}
              tone="neutral"
              detail="Completadas o canceladas"
              href="/maintenance?status=closed"
            />
          </KpiGrid>

          <section aria-labelledby="work-orders-title" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <h2 id="work-orders-title" className="text-base font-semibold text-text">
                Lista
              </h2>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <SearchBox value={filters.q} onChange={(q) => setFilters({ q })} />
                <FilterSelect id="work-orders-status" label="Estado" value={filters.status} labels={STATUS_LABELS} onChange={(status) => setFilters({ status })} />
                <FilterSelect id="work-orders-type" label="Tipo" value={filters.type} labels={TYPE_FILTER_LABELS} onChange={(type) => setFilters({ type })} />
                <FilterSelect id="work-orders-priority" label="Prioridad" value={filters.priority} labels={PRIORITY_FILTER_LABELS} onChange={(priority) => setFilters({ priority })} />
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => void ordersQuery.refetch()} disabled={ordersQuery.isFetching}>
                    <RefreshCw className={cn('h-4 w-4', ordersQuery.isFetching && 'animate-spin')} aria-hidden="true" />
                    Refrescar
                  </Button>
                  <Button onClick={() => setOrderDialog('create-order')}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Crear OT
                  </Button>
                </div>
              </div>
            </div>

            <DataTable
              caption={`Órdenes de trabajo: ${STATUS_LABELS[filters.status].toLowerCase()}`}
              what="las órdenes de trabajo"
              view={rowsView}
              columns={columns}
              getRowId={(order) => String(order.id)}
              sort={{ value: filters.sort, onChange: (next) => setFilters({ sort: next }) }}
              pagination={{
                pageIndex: filters.page - 1,
                pageSize: filters.size,
                pageSizeOptions: PAGE_SIZES,
                mode: 'client',
                onChange: ({ pageIndex, pageSize }) => setFilters({ page: pageIndex + 1, size: pageSize }),
              }}
              onRowOpen={(order) => detail.open(String(order.id))}
              rowLabel={(order) =>
                `Abrir ${TERMS.workOrder.short} ${order.id}: ${statusSpec('maintenance.type', order.maintenanceType).label.toLowerCase()}, ${vehicleName(order.vehicleId)}`
              }
              selectedRowId={detail.id}
              empty={<EmptyState {...emptyProps} />}
              onRetry={() => void ordersQuery.refetch()}
              density="compact"
            />
          </section>
        </>
      ) : tab === 'plans' ? (
        <MaintenancePlansView
          planId={planId || null}
          view={queryView(planQuery)}
          busy={planMutationPending}
          onSearch={(id) => setView({ planId: id })}
          onCreate={() => setScheduleDialog('create-plan')}
          onActivate={() => handlePlanMutation(activateSchedule, 'Plan activado')}
          onDeactivate={() => handlePlanMutation(deactivateSchedule, 'Plan desactivado')}
          onEvaluate={() => handlePlanMutation(evaluateSchedule, 'Plan evaluado')}
          onEditRules={() => setScheduleDialog('rules')}
          onRetry={() => void planQuery.refetch()}
        />
      ) : <MaintenanceCatalogView />}

      {tab === 'orders' && detail.id ? (
        <WorkOrderDrawer
          orderId={detail.id}
          order={selectedOrder}
          loading={detailId !== undefined && orderDetailQuery.isPending && orderDetailQuery.fetchStatus !== 'paused'}
          failed={orderDetailQuery.isError || orderDetailQuery.fetchStatus === 'paused'}
          busy={orderMutationPending}
          onClose={detail.close}
          onAction={setOrderDialog}
        />
      ) : null}

      <WorkOrderDialog
        type={orderDialog}
        order={selectedOrder}
        isSubmitting={orderMutationPending}
        onClose={() => setOrderDialog(null)}
        onCreate={(payload) => createOrder.mutate(payload, {
          onSuccess: (created) => {
            setOrderDialog(null);
            detail.open(String(created.id));
            toast({ title: 'OT creada', type: 'success' });
          },
          onError: (error) => handleError(error, 'No se pudo crear la OT'),
        })}
        onSchedule={(payload) => selectedOrder && scheduleOrder.mutate({ orderId: selectedOrder.id, payload: { ...payload, expectedVersion: selectedOrder.version } }, {
          ...afterOrderMutation('OT programada'),
          onError: (error) => handleError(error, 'No se pudo programar la OT'),
        })}
        onStart={(payload) => selectedOrder && startOrder.mutate({
          orderId: selectedOrder.id, payload: { ...payload, expectedVersion: selectedOrder.version },
        }, {
          ...afterOrderMutation('Mantenimiento iniciado'),
          onError: (error) => handleError(error, 'No se pudo iniciar el mantenimiento'),
        })}
        onCloseCosts={() => selectedOrder && closeOrder.mutate({
          orderId: selectedOrder.id, payload: { expectedVersion: selectedOrder.version },
        }, {
          ...afterOrderMutation('Costos cerrados'),
          onError: (error) => handleError(error, 'No se pudieron cerrar los costos'),
        })}
        onComplete={(payload) => selectedOrder && completeOrder.mutate({ orderId: selectedOrder.id, payload: { ...payload, expectedVersion: selectedOrder.version } }, {
          ...afterOrderMutation('OT completada'),
          onError: (error) => handleError(error, 'No se pudo completar la OT'),
        })}
        onCancel={(payload) => selectedOrder && cancelOrder.mutate({ orderId: selectedOrder.id, payload: { ...payload, expectedVersion: selectedOrder.version } }, {
          ...afterOrderMutation('OT cancelada'),
          onError: (error) => handleError(error, 'No se pudo cancelar la OT'),
        })}
        onJob={(payload) => selectedOrder && registerJob.mutate({ orderId: selectedOrder.id, payload }, {
          ...afterOrderMutation('Trabajo registrado'),
          onError: (error) => handleError(error, 'No se pudo registrar el trabajo'),
        })}
        onParts={(payload) => selectedOrder && requestParts.mutate({ orderId: selectedOrder.id, payload }, {
          ...afterOrderMutation('Repuesto solicitado'),
          onError: (error) => handleError(error, 'No se pudo solicitar el repuesto'),
        })}
        onReceiveParts={(payload) => selectedOrder && receiveParts.mutate({ orderId: selectedOrder.id, payload }, {
          ...afterOrderMutation('Repuesto recibido'),
          onError: (error) => handleError(error, 'No se pudo recibir el repuesto'),
        })}
        onCost={(payload) => selectedOrder && registerCost.mutate({ orderId: selectedOrder.id, payload }, {
          ...afterOrderMutation('Costo registrado'),
          onError: (error) => handleError(error, 'No se pudo registrar el costo'),
        })}
      />

      <MaintenancePlanDialog
        type={scheduleDialog}
        plan={plan}
        isSubmitting={planMutationPending}
        onClose={() => setScheduleDialog(null)}
        onCreate={(payload) => createSchedule.mutate(payload, {
          onSuccess: (created) => {
            setScheduleDialog(null);
            setView({ planId: created.id });
            toast({ title: `Plan ${created.id} creado`, type: 'success' });
          },
          onError: (error) => handleError(error, 'No se pudo crear el plan'),
        })}
        onRules={(payload) => plan && updateRules.mutate({ scheduleId: plan.id, payload }, {
          onSuccess: () => {
            setScheduleDialog(null);
            toast({ title: 'Reglas actualizadas', type: 'success' });
          },
          onError: (error) => handleError(error, 'No se pudieron actualizar las reglas'),
        })}
      />
    </section>
  );
}
