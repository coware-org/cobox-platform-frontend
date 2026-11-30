import { isAxiosError } from 'axios';
import { Play } from 'lucide-react';
import {
  Button, DataBoundary, DetailList, Drawer, DrawerSection, EmptyState, EntityLink, Skeleton, StatusBadge,
} from '@/components/ui';
import { resolveEntityName } from '@/lib/domain/entities';
import { formatDateTime, formatNumber } from '@/lib/format';
import { queryView } from '@/lib/queryView';
import { useRoute } from '../hooks';
import type { Route } from '../types';

type RouteDrawerProps = {
  routeId: string;
  isStarting: boolean;
  isMarkingDelivered: boolean;
  onClose: () => void;
  onStartRoute: (routeId: string) => void;
  onMarkOrderDelivered: (routeId: string, orderId: string) => void;
};

/** Solo una ruta que no terminó ni se canceló admite entregas. */
const acceptsDeliveries = (route: Route) => route.status === 'PLANNED' || route.status === 'IN_PROGRESS';

function RouteOrders({ route, isMarkingDelivered, onMarkOrderDelivered }: {
  route: Route;
  isMarkingDelivered: boolean;
  onMarkOrderDelivered: (routeId: string, orderId: string) => void;
}) {
  const finished = new Set(route.finishedOrderIds);
  // Una orden entregada sigue en la ruta aunque fleet solo la liste en `finishedOrderIds`.
  const orderIds = [...route.orderIds, ...route.finishedOrderIds.filter((id) => !route.orderIds.includes(id))];
  if (orderIds.length === 0) return <p className="text-sm text-text-muted">Sin órdenes en esta ruta.</p>;
  return (
    <>
      <p className="text-sm text-text-muted">
        {formatNumber(finished.size)}/{formatNumber(orderIds.length)} órdenes entregadas
      </p>
      <ul className="divide-y divide-border">
        {orderIds.map((orderId) => {
          const delivered = finished.has(orderId);
          return (
            <li key={orderId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <EntityLink kind="order" id={orderId} className="min-w-0 wrap-anywhere" />
              <div className="flex items-center gap-2">
                <span className="text-text-muted">{delivered ? 'Entregada' : 'Pendiente'}</span>
                {!delivered && acceptsDeliveries(route) ? (
                  <Button
                    variant="secondary"
                    className="h-8 px-2 text-xs"
                    disabled={isMarkingDelivered}
                    onClick={() => onMarkOrderDelivered(route.id, orderId)}
                  >
                    Marcar entregada
                  </Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function RouteDrawer({
  routeId, isStarting, isMarkingDelivered, onClose, onStartRoute, onMarkOrderDelivered,
}: RouteDrawerProps) {
  const routeQuery = useRoute(routeId);
  const route = routeQuery.data;
  const notFound = isAxiosError(routeQuery.error) && routeQuery.error.response?.status === 404;
  const name = route ? resolveEntityName('route', route.id, { routes: [route] }).name : null;
  const missing = <EmptyState variant="no-data" title="Ruta no encontrada" description="La ruta ya no existe o no está disponible." />;

  return (
    <Drawer
      open
      title={name ?? (notFound ? 'Ruta no encontrada' : 'Detalle de la ruta')}
      subtitle={route ? (
        <div className="flex flex-wrap items-center gap-2">
          Ruta {route.id}
          <StatusBadge domain="route.status" value={route.status} size="sm" />
        </div>
      ) : null}
      onClose={onClose}
      footer={route ? (
        <Button className="w-full" disabled={route.status !== 'PLANNED' || isStarting} onClick={() => onStartRoute(route.id)}>
          <Play className="h-4 w-4" aria-hidden="true" />
          Iniciar ruta
        </Button>
      ) : null}
    >
      {notFound ? missing : (
        <DataBoundary
          view={queryView(routeQuery)}
          what="la ruta"
          skeleton={<Skeleton className="h-40" />}
          empty={missing}
          onRetry={() => void routeQuery.refetch()}
        >
          {(item) => (
            <div className="space-y-6">
              <DetailList items={[
                { label: 'Conductor', value: item.driverId ? <EntityLink kind="driver" id={item.driverId} /> : 'Sin asignar' },
                { label: 'Vehículo', value: item.vehicleId ? <EntityLink kind="vehicle" id={item.vehicleId} /> : 'Sin asignar' },
                { label: 'Salida programada', value: formatDateTime(item.scheduledStart), hidden: !item.scheduledStart },
                { label: 'Fin estimado', value: formatDateTime(item.estimatedEnd), hidden: !item.estimatedEnd },
                { label: 'Inicio', value: formatDateTime(item.startedAt), hidden: !item.startedAt },
                { label: 'Fin', value: formatDateTime(item.completedAt), hidden: !item.completedAt },
                { label: 'Notas', value: item.notes, hidden: !item.notes },
              ]} />
              {item.status === 'CANCELLED' || item.cancelledAt ? (
                <DrawerSection title="Cancelación">
                  <DetailList items={[
                    { label: 'Fecha', value: formatDateTime(item.cancelledAt) },
                    { label: 'Motivo', value: item.cancelReason ?? 'Sin motivo registrado' },
                  ]} />
                </DrawerSection>
              ) : null}
              <DrawerSection title="Órdenes">
                <RouteOrders route={item} isMarkingDelivered={isMarkingDelivered} onMarkOrderDelivered={onMarkOrderDelivered} />
              </DrawerSection>
            </div>
          )}
        </DataBoundary>
      )}
    </Drawer>
  );
}
