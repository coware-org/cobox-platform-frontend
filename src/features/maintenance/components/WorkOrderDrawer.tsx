import { CircleCheck, CircleDashed } from 'lucide-react';
import { Button, DetailList, Drawer, DrawerSection, EmptyState, EntityLink, EntityName, StatusBadge } from '@/components/ui';
import { FOCUS_RING } from '@/components/ui/tone';
import { TERMS } from '@/lib/domain/glossary';
import { useEntityName } from '@/lib/domain/useEntityName';
import { formatDateTime, formatDistance, formatNumber } from '@/lib/format';
import { REASON_LABELS } from '../model/workOrders';
import type { MaintenanceOrder } from '../types';
import { WorkOrderSections } from './WorkOrderSections';

/** Las acciones del pie que abren un diálogo; "Iniciar" no pide datos y va aparte. */
export type WorkOrderAction = 'schedule' | 'complete' | 'cancel' | 'job' | 'parts' | 'receive-parts' | 'cost';

type WorkOrderDrawerProps = {
  orderId: string;
  /** La OT de la lista o del detalle; null mientras carga o si no existe. */
  order: MaintenanceOrder | null;
  loading: boolean;
  /** El detalle no se pudo leer (404, sin red): el panel lo dice en lugar de quedarse vacío. */
  failed: boolean;
  busy: boolean;
  onClose: () => void;
  onAction: (action: WorkOrderAction) => void;
  onStart: () => void;
};

const days = (value: number | null | undefined) =>
  value == null ? '—' : `${formatNumber(value)} ${value === 1 ? 'día' : 'días'}`;

/**
 * Detalle de una orden de trabajo en el panel lateral único (ux-foundations R8.2). Se titula con el
 * número de la OT y la placa del vehículo, nunca "Detalle de orden #1". Las acciones son las de
 * siempre, según el estado: el ciclo de vida de la OT no cambia en este paso.
 */
export function WorkOrderDrawer({ orderId, order, loading, failed, busy, onClose, onAction, onStart }: WorkOrderDrawerProps) {
  const vehicle = useEntityName('vehicle', order?.vehicleId);
  const title = order ? `${order.workOrderNumber ?? TERMS.workOrder.short + ' ' + order.id} · ${vehicle.name}` : `${TERMS.workOrder.short} ${orderId}`;
  const jobs = order?.jobs ?? [];
  const parts = order?.partsRequests ?? [];
  const requested = parts.filter((part) => part.status === 'REQUESTED');
  const pendingJobs = jobs.filter((job) => !job.completed);

  const footer = order ? (
    <WorkOrderActions
      order={order}
      busy={busy}
      blockers={order.closeBlockers?.map((blocker) => blocker.message).join(' ')
        ?? completionBlockers(pendingJobs.length, requested.length)}
      onAction={onAction}
      onStart={onStart}
    />
  ) : null;

  return (
    <Drawer
      open
      title={title}
      onClose={onClose}
      subtitle={
        order ? (
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge domain="maintenance.status" value={order.status} size="sm" />
            <StatusBadge domain="maintenance.priority" value={order.priority} size="sm" />
            <StatusBadge domain="maintenance.type" value={order.maintenanceType} size="sm" withIcon={false} />
          </span>
        ) : null
      }
      footer={footer}
    >
      {!order ? (
        loading ? (
          <div className="space-y-3" aria-busy="true">
            <span className="sr-only">Cargando…</span>
            <div aria-hidden="true" className="h-20 animate-pulse rounded-md bg-surface-muted" />
          </div>
        ) : (
          <EmptyState
            variant="unavailable"
            title={failed ? 'No se pudo abrir esta OT' : 'Esta OT no existe'}
            reason={failed ? 'Puede que se haya borrado o que el servicio no responda. Vuelve a la lista e inténtalo de nuevo.' : undefined}
          />
        )
      ) : (
        <div tabIndex={0} className={`space-y-6 rounded-sm ${FOCUS_RING}`}>
          <DrawerSection title="Datos de la OT">
            <DetailList
              columns={2}
              items={[
                { label: TERMS.vehicle.one, value: <EntityLink kind="vehicle" id={order.vehicleId} /> },
                { label: 'Motivo', value: REASON_LABELS[order.reason] ?? order.reason },
                { label: 'Odómetro inicial', value: formatDistance(order.openingOdometer) },
                { label: 'Odómetro final', value: formatDistance(order.closingOdometer) },
                ...(order.plannedStart ? [
                  { label: 'Inicio previsto', value: formatDateTime(order.plannedStart) },
                  { label: 'Fin previsto', value: formatDateTime(order.plannedEnd) },
                ] : [{ label: 'Días programados', value: days(order.scheduledTimelapseDays) }]),
                ...(order.plans?.length ? [{ label: 'Planes', value: order.plans.map((plan) => plan.planName).join(', ') }] : []),
                {
                  label: 'Técnico',
                  value: order.technicianId ? <EntityName kind="user" id={order.technicianId} /> : <span className="text-text-muted">Sin técnico</span>,
                },
              ]}
            />
          </DrawerSection>

          {jobs.length > 0 ? <DrawerSection title="Trabajos registrados">
              <ul className="space-y-2">
                {jobs.map((job) => (
                  <li key={job.id} className="flex items-start justify-between gap-3 rounded-lg bg-surface-muted px-3 py-2 text-sm text-text">
                    <span className="min-w-0 break-words">{job.description}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-text-muted">
                      {job.completed ? (
                        <CircleCheck className="h-3.5 w-3.5 text-status-ok-fg" aria-hidden="true" />
                      ) : (
                        <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {job.completed ? 'Hecho' : 'Pendiente'}
                    </span>
                  </li>
                ))}
              </ul>
          </DrawerSection> : null}

          {parts.length > 0 ? <DrawerSection title="Solicitudes de repuestos">
              <ul className="space-y-2">
                {parts.map((part) => (
                  <li key={part.id} className="flex items-center justify-between gap-3 rounded-lg bg-surface-muted px-3 py-2 text-sm text-text">
                    <span className="min-w-0 break-words">{`${part.partName} × ${formatNumber(part.quantity)}`}</span>
                    <StatusBadge domain="maintenance.part" value={part.status} size="sm" />
                  </li>
                ))}
              </ul>
          </DrawerSection> : null}
          <WorkOrderSections key={order.id} order={order} busy={busy} />
        </div>
      )}
    </Drawer>
  );
}

/**
 * Lo que impide completar la OT, con las mismas reglas que maintenance-service
 * (`MaintenanceOrder.complete`): se avisa antes de pulsar, no después de un error.
 */
function completionBlockers(pendingJobs: number, requestedParts: number): string | null {
  const parts = [
    pendingJobs ? `${formatNumber(pendingJobs)} ${pendingJobs === 1 ? 'trabajo pendiente' : 'trabajos pendientes'}` : null,
    requestedParts ? `${formatNumber(requestedParts)} ${requestedParts === 1 ? 'repuesto sin recibir' : 'repuestos sin recibir'}` : null,
  ].filter(Boolean);
  return parts.length ? `Para completar no puede quedar nada pendiente: hay ${parts.join(' y ')}.` : null;
}

type WorkOrderActionsProps = {
  order: MaintenanceOrder;
  busy: boolean;
  /** Por qué "Completar" va a fallar, si se sabe. */
  blockers: string | null;
  onAction: (action: WorkOrderAction) => void;
  onStart: () => void;
};

/** Las mismas acciones que antes, por estado. Una OT completada o cancelada no tiene ninguna. */
function WorkOrderActions({ order, busy, blockers, onAction, onStart }: WorkOrderActionsProps) {
  const cancel = (
    <Button variant="secondary" className="flex-auto whitespace-nowrap" disabled={busy} onClick={() => onAction('cancel')}>
      Cancelar OT
    </Button>
  );
  if (order.status === 'OPEN') {
    return (
      <div className="flex flex-wrap gap-2">
        <Button className="flex-auto whitespace-nowrap" disabled={busy} onClick={() => onAction('schedule')}>
          Programar
        </Button>
        {cancel}
      </div>
    );
  }
  if (order.status === 'SCHEDULED') {
    return (
      <div className="flex flex-wrap gap-2">
        <Button className="flex-auto whitespace-nowrap" disabled={busy} onClick={onStart}>
          Iniciar mantenimiento
        </Button>
        {cancel}
      </div>
    );
  }
  if (order.status === 'IN_PROGRESS' || order.status === 'AWAITING_PARTS') {
    return (
      <div className="space-y-2">
        {blockers ? <p className="text-xs text-text-muted" aria-live="polite">{blockers}</p> : null}
        <div className="flex flex-wrap gap-2">
          {cancel}
          <Button className="flex-auto whitespace-nowrap" disabled={busy || !!blockers || order.status === 'AWAITING_PARTS'} onClick={() => onAction('complete')}>
            Completar
          </Button>
        </div>
      </div>
    );
  }
  return null;
}
