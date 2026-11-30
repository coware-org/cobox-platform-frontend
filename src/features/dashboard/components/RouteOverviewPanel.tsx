import { ArrowRight, ClipboardList, Route, Truck, UserRound } from 'lucide-react';
import { isAxiosError } from 'axios';
import { ApiErrorState } from '@/components/shared';
import { Button, Card, Drawer, Skeleton, StatusBadge } from '@/components/ui';
import { useRouteOverview } from '../hooks';
import { formatDateTime, formatWeight } from '@/lib/format';
import type { OrderSummary } from '../types';
import { orderPlace } from '../utils/summaryLabels';

type RouteOverviewPanelProps = {
  routeId: number;
  onClose: () => void;
  onOpenVehicle: (vehicleId: number) => void;
};

function PanelSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-24" />
      <Skeleton className="h-32" />
      <Skeleton className="h-44" />
    </div>
  );
}

function EmptyPanelSection({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-text-muted">
      {message}
    </div>
  );
}

function RouteOrdersList({ orders, finishedOrderIds }: { orders: OrderSummary[]; finishedOrderIds: number[] }) {
  if (orders.length === 0) return <EmptyPanelSection message="Esta ruta no tiene órdenes." />;

  return (
    <div className="divide-y divide-border">
      {orders.map((order) => (
        <div key={order.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-subtle text-brand">
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-text">Orden {order.id}</p>
              <StatusBadge domain="order.status" value={finishedOrderIds.includes(order.id) ? 'DELIVERED' : order.status} size="sm" />
            </div>
            <p className="mt-1 text-sm text-text-muted">
              {orderPlace(order)} · {order.weightKg == null ? 'Sin peso registrado' : formatWeight(order.weightKg)}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function RouteOverviewPanel({ routeId, onClose, onOpenVehicle }: RouteOverviewPanelProps) {
  const routeQuery = useRouteOverview(routeId);
  const routeOverview = routeQuery.data;
  const isNotFound = isAxiosError(routeQuery.error) && routeQuery.error.response?.status === 404;

  return (
    <Drawer open onClose={onClose} title={routeOverview?.route.title ?? `Ruta ${routeId}`} subtitle="Detalle de la ruta">
      {routeQuery.isLoading ? <PanelSkeleton /> : null}

      {routeQuery.isError ? (
        <ApiErrorState
          title={isNotFound ? 'Ruta no encontrada' : 'No se pudo cargar la ruta'}
          message={isNotFound ? 'La ruta seleccionada ya no existe o no está disponible.' : undefined}
          onRetry={() => void routeQuery.refetch()}
        />
      ) : null}

      {routeOverview ? (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-status-info-bg text-status-info-fg">
                <Route className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-text">
                    {routeOverview.route.title ?? `Ruta ${routeOverview.route.id}`}
                  </h3>
                  <StatusBadge domain="route.status" value={routeOverview.route.status} size="sm" />
                </div>
                <p className="mt-1 text-sm text-text-muted">Generado {formatDateTime(routeOverview.generatedAt)}</p>
                <p className="mt-3 text-sm text-text-muted">
                  {routeOverview.finishedOrderIds.length}/{routeOverview.route.orderIds.length} órdenes finalizadas
                </p>
              </div>
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="p-4">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-text">
                <UserRound className="h-4 w-4 text-status-info-fg" aria-hidden="true" />
                Conductor
              </div>
              {routeOverview.driver ? (
                <div className="space-y-2 text-sm text-text-muted">
                  <p className="font-medium text-text">{routeOverview.driver.email ?? `Conductor ${routeOverview.driver.id}`}</p>
                  <p>Licencia: {routeOverview.driver.licenceNumber ?? 'sin registrar'}</p>
                  <StatusBadge domain="driver.status" value={routeOverview.driver.status} size="sm" />
                </div>
              ) : (
                <EmptyPanelSection message="Sin conductor asignado." />
              )}
            </Card>

            <Card className="p-4">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-text">
                <Truck className="h-4 w-4 text-brand" aria-hidden="true" />
                Vehículo
              </div>
              {routeOverview.vehicle ? (
                <div className="space-y-3 text-sm text-text-muted">
                  <p className="font-medium text-text">{routeOverview.vehicle.plateNumber ?? `Vehículo ${routeOverview.vehicle.id}`}</p>
                  <p>Capacidad: {routeOverview.vehicle.capacityKg == null ? 'sin registrar' : formatWeight(routeOverview.vehicle.capacityKg)}</p>
                  <StatusBadge domain="vehicle.status" value={routeOverview.vehicle.status} size="sm" />
                  <Button variant="secondary" className="w-full" onClick={() => onOpenVehicle(routeOverview.vehicle!.id)}>
                    Ver salud del vehículo
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              ) : (
                <EmptyPanelSection message="Sin vehículo asignado." />
              )}
            </Card>
          </div>

          <Card className="p-4">
            <h3 className="mb-4 text-sm font-semibold text-text">Órdenes de la ruta</h3>
            <RouteOrdersList orders={routeOverview.orders} finishedOrderIds={routeOverview.finishedOrderIds} />
          </Card>
        </div>
      ) : null}
    </Drawer>
  );
}
