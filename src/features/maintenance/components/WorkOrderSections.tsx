import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button, ConfirmDialog, DataBoundary, DetailList, DrawerSection, EmptyState, EntityName, Skeleton, StatusBadge, useToast,
} from '@/components/ui';
import { apiErrorCode, apiErrorMessage } from '@/lib/errors/apiError';
import { formatDateTime, formatHours, formatMoney, formatPercent, formatQuantity } from '@/lib/format';
import { queryView } from '@/lib/queryView';
import { maintenanceService } from '../services/maintenanceService';
import { workOrderLineService as lines } from '../services/workOrderLineService';
import type { MaintenanceOrder, WorkOrderTotals } from '../types';
import { PartPickerDialog } from './PartPickerDialog';
import { LaborLineDialog, OtherChargeDialog, ReceivePartDialog } from './WorkOrderLineDialogs';

type LineAction =
  | { type: 'add-part' | 'add-labor' | 'add-charge' }
  | { type: 'receive' | 'return' | 'delete-part' | 'delete-labor' | 'delete-charge'; lineId: number; name: string };

function CostTotals({ totals }: { totals: WorkOrderTotals }) {
  const money = (amount: number) => formatMoney(amount, totals.currency);
  return (
    <DrawerSection title="Totales">
      <DetailList columns={2} items={[
        { label: 'Repuestos', value: money(totals.partsTotal) },
        { label: 'Mano de obra', value: money(totals.laborTotal) },
        { label: 'Otros cargos', value: money(totals.otherTotal) },
        { label: 'Total de la OT', value: money(totals.grandTotal) },
      ]} />
      {totals.taxBreakdown.length ? (
        <>
          <h4 className="mt-4 text-sm font-semibold text-text">Desglose de IGV</h4>
          <DetailList columns={2} items={totals.taxBreakdown.flatMap((group) => {
            const rate = formatPercent(group.igvRate, 2);
            return [
              { label: 'Base · ' + rate, value: money(group.base) },
              { label: 'IGV · ' + rate, value: money(group.igv) },
            ];
          })} />
        </>
      ) : null}
    </DrawerSection>
  );
}

function LineList({ empty, children }: { empty: string; children: ReactNode[] }) {
  return children.length ? <ul className="space-y-2">{children}</ul> : <p className="text-sm text-text-muted">{empty}</p>;
}

function LineRow({ name, detail, amount, children }: { name: string; detail: ReactNode; amount: string; children?: ReactNode }) {
  return (
    <li className="space-y-2 rounded-lg bg-surface-muted px-3 py-2 text-sm text-text">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 break-words">
          <p className="font-medium">{name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-muted">{detail}</div>
        </div>
        <span className="shrink-0 tabular-nums">{amount}</span>
      </div>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </li>
  );
}

export function WorkOrderSections({ order, busy }: { order: MaintenanceOrder; busy: boolean }) {
  const [action, setAction] = useState<LineAction | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const detailLoaded = order.partLines !== undefined;
  const orderKey = ['maintenance-orders', order.id] as const;
  const history = useQuery({
    queryKey: [...orderKey, 'status-history'],
    enabled: detailLoaded,
    queryFn: () => maintenanceService.getMaintenanceOrderStatusHistory(order.id),
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['maintenance-orders'] });
  const mutation = useMutation({
    mutationFn: (execute: () => Promise<MaintenanceOrder>) => execute(),
    onSuccess: (updated) => {
      queryClient.setQueryData(orderKey, updated);
      refresh();
      setAction(null);
    },
    onError: (error) => {
      if (apiErrorCode(error) === 'STALE_VERSION') refresh();
      toast({ type: 'error', title: apiErrorMessage(error, 'No se pudo actualizar la OT') });
    },
  });

  const pending = busy || mutation.isPending;
  const close = () => { if (!mutation.isPending) setAction(null); };
  const version = { expectedVersion: order.version };
  const legacy = order.costSource === 'LEGACY' || (order.costSource === undefined && order.totalCostAmount != null);
  const inShop = order.status === 'IN_PROGRESS' || order.status === 'AWAITING_PARTS';
  const lineEditable = detailLoaded && !legacy && (order.status === 'OPEN' || order.status === 'SCHEDULED' || inShop);
  const chargeEditable = lineEditable || (detailLoaded && !legacy && order.status === 'COMPLETED');
  const actions = (label: string, handler: () => void) => (
    <Button variant="secondary" disabled={pending} onClick={handler}>{label}</Button>
  );

  return (
    <>
      {detailLoaded ? (
        <>
          <DrawerSection title="Repuestos" actions={lineEditable ? actions('Añadir repuesto', () => setAction({ type: 'add-part' })) : undefined}>
            <LineList empty="Sin líneas de repuesto">
              {(order.partLines ?? []).map((part) => (
                <LineRow key={part.id} name={part.description} amount={formatMoney(part.lineTotal, order.totals?.currency)}
                  detail={<>
                    <span>{part.sku}</span><span>{formatQuantity(part.quantity, part.unit)}</span>
                    <StatusBadge domain="maintenance.partLine" value={part.status} size="sm" />
                    {part.priceStatus === 'SIMULADO' ? <StatusBadge domain="maintenance.priceStatus" value={part.priceStatus} size="sm" /> : null}
                  </>}>
                  {lineEditable && (part.status === 'PLANNED' || part.status === 'PENDING_STOCK')
                    ? actions('Retirar repuesto', () => setAction({ type: 'delete-part', lineId: part.id, name: part.description })) : null}
                  {lineEditable && inShop && part.status === 'PENDING_STOCK' ? <>
                    {actions('Entregar', () => mutation.mutate(() => lines.issuePart(order.id, part.id, version)))}
                    {actions('Recibir', () => setAction({ type: 'receive', lineId: part.id, name: part.description }))}
                  </> : null}
                  {lineEditable && inShop && part.status === 'ISSUED'
                    ? actions('Devolver', () => setAction({ type: 'return', lineId: part.id, name: part.description })) : null}
                </LineRow>
              ))}
            </LineList>
          </DrawerSection>
          <DrawerSection title="Mano de obra" actions={lineEditable ? actions('Añadir mano de obra', () => setAction({ type: 'add-labor' })) : undefined}>
            <LineList empty="Sin tareas de mano de obra">
              {(order.laborLines ?? []).map((line) => (
                <LineRow key={line.id} name={line.description} amount={formatMoney(line.lineTotal, order.totals?.currency)}
                  detail={<>
                    <span>{formatHours(line.hours)}</span>
                    <span>{({ OPEN: 'Pendiente', COMPLETED: 'Completada', CANCELLED: 'Cancelada' })[line.status]}</span>
                    {line.technicianId ? <EntityName kind="user" id={line.technicianId} /> : null}
                    {line.priceStatus === 'SIMULADO' ? <StatusBadge domain="maintenance.priceStatus" value={line.priceStatus} size="sm" /> : null}
                  </>}>
                  {lineEditable && line.status === 'OPEN' ? <>
                    {inShop ? actions('Completar tarea', () => mutation.mutate(() => lines.completeLabor(order.id, line.id, version))) : null}
                    {actions('Retirar tarea', () => setAction({ type: 'delete-labor', lineId: line.id, name: line.description }))}
                  </> : null}
                </LineRow>
              ))}
            </LineList>
          </DrawerSection>
          <DrawerSection title="Otros cargos" actions={chargeEditable ? actions('Añadir otro cargo', () => setAction({ type: 'add-charge' })) : undefined}>
            <LineList empty="Sin otros cargos">
              {(order.otherCharges ?? []).map((charge) => (
                <LineRow key={charge.id} name={charge.description} amount={formatMoney(charge.amount, order.totals?.currency)}
                  detail={<><span>{charge.documentRef}</span><span>{'IGV ' + formatPercent(charge.igvRate, 2)}</span></>}>
                  {chargeEditable && charge.status === 'ACTIVE'
                    ? actions('Retirar cargo', () => setAction({ type: 'delete-charge', lineId: charge.id, name: charge.description })) : null}
                </LineRow>
              ))}
            </LineList>
          </DrawerSection>
        </>
      ) : null}
      {order.totals ? <CostTotals totals={order.totals} /> : null}
      {legacy ? (
        <DrawerSection title="Importe registrado">
          <DetailList items={[{
            label: 'Costo total',
            value: formatMoney(order.legacyCost?.amount ?? order.totalCostAmount, order.legacyCost?.currency ?? order.totalCostCurrency),
          }]} />
        </DrawerSection>
      ) : null}
      {detailLoaded ? (
        <DrawerSection title="Historial">
          <DataBoundary view={queryView(history)} what="el historial de la OT"
            skeleton={<Skeleton className="h-16 w-full" />}
            empty={<EmptyState variant="no-data" title="Sin cambios de estado registrados" />}
            onRetry={() => void history.refetch()}>
            {(changes) => (
              <ol className="space-y-2">
                {changes.map((change, index) => (
                  <li key={change.changedAt + '-' + index} className="flex flex-wrap items-center gap-2 text-sm text-text">
                    <time dateTime={change.changedAt}>{formatDateTime(change.changedAt)}</time>
                    <StatusBadge domain="maintenance.status" value={change.toStatus} size="sm" />
                    {change.changedBy === 'system' ? 'Sistema' : change.changedBy === 'seed' ? 'Datos de ejemplo'
                      : <EntityName kind="user" id={change.changedBy} />}
                    {change.note ? <span className="basis-full break-words text-text-muted">{change.note}</span> : null}
                  </li>
                ))}
              </ol>
            )}
          </DataBoundary>
        </DrawerSection>
      ) : null}
      {action?.type === 'add-part' ? <PartPickerDialog vehicleId={order.vehicleId} pending={pending} onClose={close}
        onSave={(payload) => mutation.mutate(() => lines.addPart(order.id, { ...payload, ...version }))} /> : null}
      {action?.type === 'add-labor' ? <LaborLineDialog order={order} pending={pending} onClose={close}
        onSave={(payload) => mutation.mutate(() => lines.addLabor(order.id, { ...payload, ...version }))} /> : null}
      {action?.type === 'add-charge' ? <OtherChargeDialog pending={pending} onClose={close}
        onSave={(payload) => mutation.mutate(() => lines.addOtherCharge(order.id, { ...payload, ...version }))} /> : null}
      {action?.type === 'receive' ? <ReceivePartDialog pending={pending} onClose={close}
        onSave={(payload) => mutation.mutate(() => lines.receivePart(order.id, action.lineId, { ...payload, ...version }))} /> : null}
      {action?.type === 'return' ? <ConfirmDialog open title="Devolver repuesto" body={'«' + action.name + '» volverá al almacén.'}
        confirmLabel="Devolver" pending={pending} onClose={close} note={{ label: 'Motivo', required: true, maxLength: 300 }}
        onConfirm={(note) => { if (note) mutation.mutate(() => lines.returnPart(order.id, action.lineId, { note, ...version })); }} /> : null}
      {action && (action.type === 'delete-part' || action.type === 'delete-labor' || action.type === 'delete-charge') ? (
        <ConfirmDialog open title="Retirar línea de la OT" body={'Se retirará «' + action.name + '» de la OT.'}
          confirmLabel="Retirar línea" tone="danger" pending={pending} onClose={close}
          onConfirm={() => {
            const remove = action.type === 'delete-part' ? lines.deletePart
              : action.type === 'delete-labor' ? lines.deleteLabor : lines.deleteOtherCharge;
            mutation.mutate(() => remove(order.id, action.lineId, version));
          }} />
      ) : null}
    </>
  );
}
