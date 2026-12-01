import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createColumnHelper } from '@tanstack/react-table';
import { Button, DataTable, Dialog, EmptyState, EntityLink, FormField, Select, StatusBadge, useToast } from '@/components/ui';
import { statusSpec } from '@/lib/domain/statuses';
import { apiErrorCode, apiErrorMessage } from '@/lib/errors';
import { formatDate, formatDistance, formatHours } from '@/lib/format';
import { mapView, queryView } from '@/lib/queryView';
import { enumValue, useUrlState } from '@/lib/urlState';
import { maintenancePlanService } from '../services/maintenancePlanService';
import type { MaintenanceOrder, PlanDueStatus, VehicleMaintenancePlan } from '../types';
import { BaselineDialog, MeterReadingDialog } from './VehiclePlanDialogs';

const STATUSES = ['OVERDUE', 'DUE_SOON', 'OK', 'NO_BASELINE', 'NO_READING', 'IN_WORK_ORDER'] as const;
const VIEW_URL = { planStatus: enumValue(['all', 'due', ...STATUSES], { default: 'all' }) };
const OPEN_ORDER_STATUSES = new Set(['OPEN', 'SCHEDULED', 'IN_PROGRESS', 'AWAITING_PARTS']);
const planKey = ['maintenance-vehicle-plans'] as const;
const column = createColumnHelper<VehicleMaintenancePlan>();

type PlanAction = { type: 'readings' | 'baseline' | 'work-order'; plan: VehicleMaintenancePlan };
type Props = { orders: MaintenanceOrder[] | undefined; onOpenOrder: (id: number) => void };

export function VehiclePlansView({ orders, onOpenOrder }: Props) {
  const [{ planStatus }, setFilters] = useUrlState(VIEW_URL);
  const [action, setAction] = useState<PlanAction | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const openOrders = new Map(orders?.filter((order) => OPEN_ORDER_STATUSES.has(order.status))
    .map((order) => [order.vehicleId, order]));
  const selectedOrder = action ? openOrders.get(action.plan.vehicleId) : undefined;

  const refreshPlans = () => {
    void queryClient.invalidateQueries({ queryKey: planKey });
  };
  const createOrder = useMutation({
    mutationFn: (plan: VehicleMaintenancePlan) =>
      maintenancePlanService.createWorkOrder(plan.id, { expectedVersion: plan.version }),
    onSuccess: (order) => {
      queryClient.setQueryData(['maintenance-orders', order.id], order);
      void queryClient.invalidateQueries({ queryKey: ['maintenance-orders'] });
      refreshPlans();
      toast({ type: 'success', title: 'Plan incorporado a la OT' });
      onOpenOrder(order.id);
    },
    onError: (error) => {
      if (apiErrorCode(error) === 'STALE_VERSION') {
        refreshPlans();
        setAction(null);
      }
      toast({ type: 'error', title: apiErrorMessage(error, 'No se pudo incorporar el plan a la OT') });
    },
  });

  const columns = [
    column.accessor('planName', {
      header: 'Plan',
      cell: ({ row, getValue }) => <>
        <p className="font-medium">{getValue()}</p>
        <p className="text-xs text-text-muted">{row.original.planCode}</p>
      </>,
    }),
    column.accessor('vehicleId', {
      header: 'Vehículo',
      cell: ({ getValue }) => <EntityLink kind="vehicle" id={getValue()} />,
    }),
    column.accessor('dueStatus', {
      header: 'Estado',
      cell: ({ row, getValue }) => row.original.active ? (
        <div className="space-y-1">
          <StatusBadge domain="maintenance.planDue" value={getValue()} size="sm" />
          {row.original.beyondTolerance ? <p className="text-xs text-status-critical-fg">Fuera de tolerancia</p> : null}
        </div>
      ) : <span className="text-text-muted">Inactivo</span>,
    }),
    column.display({
      id: 'due',
      header: 'Próximo vencimiento',
      cell: ({ row: { original: plan } }) => {
        const values = [
          plan.nextDueOdometerKm == null ? null : formatDistance(plan.nextDueOdometerKm),
          plan.nextDueEngineHours == null ? null : formatHours(plan.nextDueEngineHours),
          plan.nextDueAt == null ? null : formatDate(plan.nextDueAt),
        ].filter(Boolean);
        return values.length ? values.join(' · ') : '—';
      },
    }),
    column.display({
      id: 'actions',
      header: 'Acciones',
      cell: ({ row: { original: plan } }) => {
        const order = openOrders.get(plan.vehicleId);
        return (
          <div className="flex flex-wrap gap-2">
            {plan.active && plan.dueStatus !== 'IN_WORK_ORDER' ? (
              <Button variant="secondary" disabled={orders === undefined}
                onClick={() => setAction({ type: 'work-order', plan })}>
                {order ? 'Añadir a la OT abierta' : 'Crear OT'}
              </Button>
            ) : order && plan.dueStatus === 'IN_WORK_ORDER' ? (
              <Button variant="secondary" onClick={() => onOpenOrder(order.id)}>Ver OT</Button>
            ) : null}
            <Button variant="ghost" onClick={() => setAction({ type: 'readings', plan })}>Lecturas</Button>
            <Button variant="ghost" onClick={() => setAction({ type: 'baseline', plan })}>Línea base</Button>
          </div>
        );
      },
    }),
  ];

  const statuses = planStatus === 'due' ? (['OVERDUE', 'DUE_SOON'] as const) : [planStatus];
  const closeAction = () => { if (!createOrder.isPending) setAction(null); };
  const actionTitle = selectedOrder ? 'Añadir a la OT abierta' : 'Crear OT';

  return (
    <section aria-labelledby="vehicle-plans-title" className="space-y-4">
      <h2 id="vehicle-plans-title" className="sr-only">Planes por vehículo</h2>
      <div className="max-w-xs">
        <FormField label="Estado del plan">
          {(field) => <Select {...field} value={planStatus}
            onChange={(event) => setFilters({ planStatus: event.target.value as typeof planStatus })}>
            <option value="all">Todos los estados</option>
            <option value="due">Vencidos y por vencer</option>
            {STATUSES.map((status) => <option key={status} value={status}>{statusSpec('maintenance.planDue', status).label}</option>)}
          </Select>}
        </FormField>
      </div>
      {statuses.map((status) => (
        <VehiclePlansTable key={status} status={status} showHeading={planStatus === 'due'} columns={columns} />
      ))}
      {action?.type === 'readings' ? (
        <MeterReadingDialog vehicleId={action.plan.vehicleId} onClose={closeAction} onChange={refreshPlans} />
      ) : null}
      {action?.type === 'baseline' ? (
        <BaselineDialog plan={action.plan} onClose={closeAction} onChange={refreshPlans} />
      ) : null}
      {action?.type === 'work-order' ? (
        <Dialog open title={actionTitle} onClose={closeAction} size="sm"
          footer={<>
            <Button variant="secondary" onClick={closeAction} disabled={createOrder.isPending}>Volver</Button>
            <Button onClick={() => createOrder.mutate(action.plan)} disabled={createOrder.isPending}>{actionTitle}</Button>
          </>}>
          <p className="text-sm text-text">
            {action.plan.planName} · <EntityLink kind="vehicle" id={action.plan.vehicleId} />
          </p>
          {selectedOrder ? <p className="mt-2 text-sm text-text-muted">{selectedOrder.workOrderNumber ?? `OT ${selectedOrder.id}`}</p> : null}
        </Dialog>
      ) : null}
    </section>
  );
}

function VehiclePlansTable({ status, showHeading, columns }: {
  status: PlanDueStatus | 'all';
  showHeading: boolean;
  columns: Parameters<typeof DataTable<VehicleMaintenancePlan>>[0]['columns'];
}) {
  const plans = useInfiniteQuery({
    queryKey: [...planKey, status],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => maintenancePlanService.vehiclePlans({
      dueStatus: status === 'all' ? undefined : status, cursor: pageParam,
    }),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const title = status === 'OVERDUE' ? 'Planes vencidos' : status === 'DUE_SOON' ? 'Planes por vencer' : 'Planes por vehículo';

  return (
    <div className="space-y-2">
      {showHeading ? <h3 className="text-base font-semibold text-text">{title}</h3> : null}
      <DataTable caption={title} what="los planes" columns={columns}
        view={mapView(queryView(plans), ({ pages }) => pages.flatMap((page) => page.items))}
        getRowId={(plan) => String(plan.id)}
        empty={<EmptyState variant="filtered" title={status === 'all' ? 'Sin planes por vehículo' : 'Sin planes en este estado'} />}
        onRetry={() => void plans.refetch()} />
      {plans.hasNextPage ? (
        <div className="flex justify-end">
          <Button variant="secondary" disabled={plans.isFetching}
            onClick={() => void plans.fetchNextPage()}>{plans.isFetchNextPageError ? 'Reintentar' : 'Cargar más planes'}</Button>
        </div>
      ) : null}
    </div>
  );
}
