import { useState } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { Plus, RefreshCw, Search } from 'lucide-react';
import { ApiErrorState } from '@/components/shared';
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  EntityLink,
  EntityName,
  Input,
  KpiCard,
  KpiGrid,
  PageHeader,
  Select,
  Skeleton,
  StatusBadge,
  useToast,
  type EmptyStateProps,
} from '@/components/ui';
import { TERMS } from '@/lib/domain/glossary';
import { statusSpec, type StatusDomain } from '@/lib/domain/statuses';
import { useEntityOptions } from '@/lib/domain/useEntityName';
import { formatDistance, formatMoney } from '@/lib/format';
import { mapView, measuredFrom, queryView, type QueryView } from '@/lib/queryView';
import { enumValue, int, sort, text, useUrlDetail, useUrlState } from '@/lib/urlState';
import { cn } from '@/utils';
import { apiErrorMessage } from '@/utils/apiError';
import { formatApiDateTime } from '@/utils/dates';
import {
  MaintenancePlanDialog,
  WorkOrderDialog,
  WorkOrderDrawer,
  type MaintenancePlanDialogType,
  type WorkOrderDialogType,
} from '../components';
import {
  useActivateMaintenanceSchedule,
  useCancelMaintenanceOrder,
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
  formatRuleThresholds,
  hasExtraFilters,
  PRIORITY_FILTERS,
  REASON_LABELS,
  STATUS_FILTERS,
  TYPE_FILTERS,
  WORK_ORDER_PRIORITIES,
  WORK_ORDER_TYPES,
  workOrderCounts,
  type WorkOrderPriorityFilter,
  type WorkOrderStatusFilter,
  type WorkOrderTypeFilter,
} from '../model/workOrders';
import type { MaintenanceOrder, MaintenanceSchedule } from '../types';

type TabKey = 'orders' | 'schedules';
type OrderDialog = WorkOrderDialogType | null;
type ScheduleDialogType = MaintenancePlanDialogType | null;

const PAGE_SIZES = [10, 20, 50] as const;

/**
 * La vista de la lista en la URL (R10): por defecto todas, lo pendiente primero y, a igual estado,
 * la más urgente. La OT abierta va aparte, en `?maintenanceOrderId=` (`useUrlDetail`).
 */
const WORK_ORDERS_URL = {
  status: enumValue(STATUS_FILTERS, { default: 'all' }),
  type: enumValue(TYPE_FILTERS, { default: 'all' }),
  priority: enumValue(PRIORITY_FILTERS, { default: 'all' }),
  q: text(),
  sort: sort(['id', 'status', 'priority'], { default: 'status:desc,priority:desc' }),
  page: int({ default: 1, min: 1 }),
  size: int({ default: 20, min: 5, max: 100 }),
};

const STATUS_LABELS: Record<WorkOrderStatusFilter, string> = {
  all: 'Todas',
  closed: 'Cerradas',
  OPEN: 'Abiertas',
  SCHEDULED: 'Programadas',
  IN_PROGRESS: 'En curso',
  COMPLETED: 'Completadas',
  CANCELLED: 'Canceladas',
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
        {(Object.keys(labels) as V[]).map((option) => (
          <option key={option} value={option}>
            {labels[option]}
          </option>
        ))}
      </Select>
    </div>
  );
}

const TYPE_FILTER_LABELS: Record<WorkOrderTypeFilter, string> = { all: 'Todos', ...typeLabels };
const PRIORITY_FILTER_LABELS: Record<WorkOrderPriorityFilter, string> = { all: 'Todas', ...priorityLabels };

/**
 * Mantenimiento (ux-foundations PR 8, solo primitivas): las órdenes de trabajo (OT) y los planes de
 * mantenimiento. Los filtros, el orden, la página y la OT abierta viven en la URL. Sin red o con el
 * servicio caído, "No disponible", nunca 0 (U02). El modelo de la OT no cambia: es del paso 5.
 */
export function MaintenancePage() {
  const [tab, setTab] = useState<TabKey>('orders');
  const [filters, setFilters] = useUrlState(WORK_ORDERS_URL);
  const detail = useUrlDetail('maintenanceOrderId');
  const [orderDialog, setOrderDialog] = useState<OrderDialog>(null);
  const [scheduleDialog, setScheduleDialog] = useState<ScheduleDialogType>(null);
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [scheduleId, setScheduleId] = useState<number>();
  const [localSchedule, setLocalSchedule] = useState<MaintenanceSchedule | null>(null);

  const { toast } = useToast();
  const ordersQuery = useMaintenanceOrders();
  const detailId = detail.id && /^\d+$/.test(detail.id) ? Number(detail.id) : undefined;
  const orderDetailQuery = useMaintenanceOrderById(detailId);
  const scheduleQuery = useMaintenanceScheduleById(scheduleId);
  const vehicleOptions = useEntityOptions('vehicle');

  const createOrder = useCreateMaintenanceOrder();
  const scheduleOrder = useScheduleMaintenanceOrder();
  const startOrder = useStartMaintenanceOrder();
  const completeOrder = useCompleteMaintenanceOrder();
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
  const displayedSchedule = scheduleQuery.data ?? localSchedule;
  const filtered = hasExtraFilters(filters);
  const emptyProps = emptyFor(filters.status, filtered, () => setFilters({ type: 'all', priority: 'all', q: '' }));
  const orderMutationPending =
    createOrder.isPending || scheduleOrder.isPending || startOrder.isPending || completeOrder.isPending || cancelOrder.isPending ||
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

  const handleSearchSchedule = () => {
    const parsed = Number(scheduleSearch);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      toast({ title: 'Ingresa un ID de programacion valido', type: 'error' });
      return;
    }
    setScheduleId(parsed);
    setLocalSchedule(null);
  };

  const handleScheduleMutation = (
    mutation: { mutate: (id: number, options: { onSuccess: (schedule: MaintenanceSchedule) => void; onError: (error: unknown) => void }) => void },
    successTitle: string,
  ) => {
    if (!displayedSchedule) return;
    mutation.mutate(displayedSchedule.id, {
      onSuccess: (updated) => {
        setLocalSchedule(updated);
        setScheduleId(updated.id);
        toast({ title: successTitle, type: 'success' });
      },
      onError: (error) => handleError(error, 'No se pudo actualizar la programacion'),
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
          <div role="tablist" aria-label="Vista" className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-surface p-1">
            <Button role="tab" aria-selected={tab === 'orders'} variant={tab === 'orders' ? 'primary' : 'ghost'} onClick={() => setTab('orders')}>
              {TERMS.workOrder.many}
            </Button>
            <Button role="tab" aria-selected={tab === 'schedules'} variant={tab === 'schedules' ? 'primary' : 'ghost'} onClick={() => setTab('schedules')}>
              Programaciones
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
      ) : (
        <SchedulesView
          scheduleSearch={scheduleSearch}
          setScheduleSearch={setScheduleSearch}
          schedule={displayedSchedule}
          isLoading={scheduleQuery.isLoading}
          isError={scheduleQuery.isError}
          onSearch={handleSearchSchedule}
          onCreate={() => setScheduleDialog('create-plan')}
          onActivate={() => handleScheduleMutation(activateSchedule, 'Programacion activada')}
          onDeactivate={() => handleScheduleMutation(deactivateSchedule, 'Programacion desactivada')}
          onEvaluate={() => handleScheduleMutation(evaluateSchedule, 'Programacion evaluada')}
          onEditRules={() => setScheduleDialog('rules')}
          onRetry={() => void scheduleQuery.refetch()}
        />
      )}

      {detail.id ? (
        <WorkOrderDrawer
          orderId={detail.id}
          order={selectedOrder}
          loading={ordersQuery.isPending || orderDetailQuery.isPending}
          failed={orderDetailQuery.isError}
          busy={orderMutationPending}
          onClose={detail.close}
          onAction={setOrderDialog}
          onStart={() =>
            selectedOrder &&
            startOrder.mutate(selectedOrder.id, {
              onSuccess: () => toast({ title: 'Mantenimiento iniciado', type: 'success' }),
              onError: (error) => handleError(error, 'No se pudo iniciar el mantenimiento'),
            })
          }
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
        onSchedule={(payload) => selectedOrder && scheduleOrder.mutate({ orderId: selectedOrder.id, payload }, {
          ...afterOrderMutation('OT programada'),
          onError: (error) => handleError(error, 'No se pudo programar la OT'),
        })}
        onComplete={(payload) => selectedOrder && completeOrder.mutate({ orderId: selectedOrder.id, payload }, {
          ...afterOrderMutation('OT completada'),
          onError: (error) => handleError(error, 'No se pudo completar la OT'),
        })}
        onCancel={(payload) => selectedOrder && cancelOrder.mutate({ orderId: selectedOrder.id, payload }, {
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
        plan={displayedSchedule}
        isSubmitting={createSchedule.isPending || updateRules.isPending}
        onClose={() => setScheduleDialog(null)}
        onCreate={(payload) => createSchedule.mutate(payload, {
          onSuccess: (created) => {
            setScheduleDialog(null);
            setLocalSchedule(created);
            setScheduleId(created.id);
            setScheduleSearch(String(created.id));
            toast({ title: 'Programacion creada', type: 'success' });
          },
          onError: (error) => handleError(error, 'No se pudo crear la programacion'),
        })}
        onRules={(payload) => displayedSchedule && updateRules.mutate({ scheduleId: displayedSchedule.id, payload }, {
          onSuccess: (updated) => {
            setScheduleDialog(null);
            setLocalSchedule(updated);
            setScheduleId(updated.id);
            toast({ title: 'Reglas actualizadas', type: 'success' });
          },
          onError: (error) => handleError(error, 'No se pudieron actualizar las reglas'),
        })}
      />
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-medium text-slate-950">{value}</p>
    </div>
  );
}

function SchedulesView({
  scheduleSearch,
  setScheduleSearch,
  schedule,
  isLoading,
  isError,
  onSearch,
  onCreate,
  onActivate,
  onDeactivate,
  onEvaluate,
  onEditRules,
  onRetry,
}: {
  scheduleSearch: string;
  setScheduleSearch: (value: string) => void;
  schedule: MaintenanceSchedule | null | undefined;
  isLoading: boolean;
  isError: boolean;
  onSearch: () => void;
  onCreate: () => void;
  onActivate: () => void;
  onDeactivate: () => void;
  onEvaluate: () => void;
  onEditRules: () => void;
  onRetry: () => void;
}) {
  return (
    <div className="space-y-4">
      <Card className="border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
        El backend actual no expone listado de programaciones. Usa busqueda por ID o crea una nueva programacion.
      </Card>
      <Card className="flex flex-col gap-3 p-5 md:flex-row md:items-center">
        <Input aria-label="ID de programación" value={scheduleSearch} onChange={(event) => setScheduleSearch(event.target.value)} placeholder="ID de programacion" type="number" />
        <Button onClick={onSearch}>Consultar</Button>
        <Button variant="secondary" onClick={onCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Crear programacion
        </Button>
      </Card>
      {isError ? <ApiErrorState title="Programacion no encontrada" onRetry={onRetry} /> : null}
      {isLoading ? <Skeleton className="h-40" /> : null}
      {schedule ? (
        <Card className="p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">Programacion #{schedule.id}</h2>
              <p className="mt-1 text-sm text-slate-500">Vehiculo #{schedule.vehicleId}</p>
            </div>
            <Badge className={schedule.status === 'ACTIVE' ? 'bg-[#DFF6F1] text-[#0F766E]' : 'bg-slate-100 text-slate-700'}>
              {schedule.status === 'ACTIVE' ? 'Activa' : 'Inactiva'}
            </Badge>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <Info label="Ultima evaluacion" value={formatApiDateTime(schedule.lastEvaluationAt)} />
            <Info label="Proxima evaluacion" value={formatApiDateTime(schedule.nextEvaluationAt)} />
          </div>
          <div className="mt-5">
            <h3 className="mb-3 text-sm font-semibold text-slate-950">Reglas</h3>
            <div className="grid gap-2 md:grid-cols-2">
              {(schedule.rules ?? []).map((rule, index) => (
                <div key={`${rule.name}-${index}`} className="rounded-lg border border-[#E2E8F0] p-3 text-sm">
                  <p className="font-medium text-slate-950">{rule.name}</p>
                  <p className="mt-1 text-slate-500">{formatRuleThresholds(rule)}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-4">
            {schedule.status === 'ACTIVE' ? <Button variant="secondary" onClick={onDeactivate}>Desactivar</Button> : <Button onClick={onActivate}>Activar</Button>}
            <Button variant="secondary" onClick={onEvaluate}>Evaluar</Button>
            <Button variant="secondary" onClick={onEditRules}>Actualizar reglas</Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
