import { Truck, UserRound } from 'lucide-react';
import { Button, Card, StatusBadge } from '@/components/ui';
import { FOCUS_RING } from '@/components/ui/tone';
import { assignmentAvailability } from '../services/routeAssignmentPlan';
import type { Route } from '../types';

type RouteCardProps = {
  route: Route;
  driverLabel: string;
  vehicleLabel: string;
  onAssign: (route: Route) => void;
  onViewDetails: (routeId: string) => void;
};

/**
 * La tarjeta expone una sola accion. Ordenes, vehiculo y conductor se
 * configuran juntos desde el dialogo de asignacion.
 */
export function RouteCard({
  route,
  driverLabel,
  vehicleLabel,
  onAssign,
  onViewDetails,
}: RouteCardProps) {
  const orderIds = route.orderIds ?? [];
  const finishedOrderIds = route.finishedOrderIds ?? [];

  return (
    <Card data-route-id={route.id} className="flex flex-col justify-between p-5 transition-colors hover:border-border-control">
      <div className="space-y-4">
        <div>
          <h2>
            <button
              type="button"
              onClick={() => onViewDetails(route.id)}
              className={'block min-h-6 max-w-full rounded-sm text-left text-base font-semibold text-text hover:underline ' + FOCUS_RING}
              aria-label={`Ver detalle de la ruta ${route.title}`}
            >
              <span className="line-clamp-2 wrap-anywhere">{route.title}</span>
            </button>
          </h2>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <StatusBadge domain="route.status" value={route.status} size="sm" />
            <p className="text-xs tabular-nums text-text-muted">
              {finishedOrderIds.length}/{orderIds.length} órdenes finalizadas
            </p>
          </div>
        </div>

        <div className="space-y-2 text-xs text-text-muted">
          <div className="flex items-center justify-between gap-3 border-b border-border pb-1.5">
            <span className="inline-flex items-center gap-1 font-medium text-text-muted">
              <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
              Conductor
            </span>
            <span className="min-w-0 text-right font-medium wrap-anywhere text-text">{driverLabel}</span>
          </div>
          <div className="flex items-center justify-between gap-3 border-b border-border pb-1.5">
            <span className="inline-flex items-center gap-1 font-medium text-text-muted">
              <Truck className="h-3.5 w-3.5" aria-hidden="true" />
              Vehículo
            </span>
            <span className="min-w-0 text-right font-medium wrap-anywhere text-text">{vehicleLabel}</span>
          </div>
        </div>
      </div>

      <div className="mt-4 border-t border-border pt-3">
        <Button
          variant="secondary"
          className="h-9"
          disabled={!assignmentAvailability(route).canEditOrders}
          onClick={() => onAssign(route)}
        >
          Asignar
        </Button>
      </div>
    </Card>
  );
}
