import { Ban, CheckCircle2, Circle, Clock } from 'lucide-react';
import { statusSpec } from '@/lib/domain/statuses';
import type { Order, OrderStatus } from '../types';

const STEPS: { key: OrderStatus; description: string }[] = [
  { key: 'RECEIVED', description: 'La orden se registró en el sistema.' },
  { key: 'PROCESSING', description: 'La orden se está preparando en el almacén.' },
  { key: 'READY_FOR_DISPATCH', description: 'La orden puede asignarse a una ruta.' },
  { key: 'IN_TRANSIT', description: 'El conductor lleva la orden a su destino.' },
  { key: 'DELIVERED', description: 'La orden se entregó con su evidencia.' },
];

/** El recorrido de la orden por sus estados. Una orden cancelada no marca ningún paso como hecho. */
export function OrderTraceability({ order }: { order: Order }) {
  const cancelled = order.status === 'CANCELLED';
  const current = STEPS.findIndex((step) => step.key === order.status);

  return (
    <div className="space-y-3">
      {cancelled ? (
        <p className="flex items-center gap-2 text-sm text-text-muted">
          <Ban className="h-4 w-4" aria-hidden="true" />
          La orden se canceló.
        </p>
      ) : null}
      <ol className="space-y-4 border-l border-border pl-6">
        {STEPS.map((step, index) => {
          const done = !cancelled && (index < current || order.status === 'DELIVERED');
          const isCurrent = !cancelled && index === current;
          const Icon = done ? CheckCircle2 : isCurrent ? Clock : Circle;
          const state = done ? 'Hecho' : isCurrent ? 'Estado actual' : 'Pendiente';
          return (
            <li key={step.key} className="relative" aria-current={isCurrent ? 'step' : undefined}>
              <span className="absolute -left-9 top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-surface">
                <Icon
                  className={`h-5 w-5 ${done ? 'text-status-ok-fg' : isCurrent ? 'text-status-info-fg' : 'text-text-muted'}`}
                  aria-hidden="true"
                />
              </span>
              <p className={`text-sm ${isCurrent ? 'font-semibold text-text' : done ? 'text-text' : 'text-text-muted'}`}>
                {statusSpec('order.status', step.key).label}
                <span className="sr-only">: {state}</span>
              </p>
              <p className="mt-0.5 text-xs text-text-muted">{step.description}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
