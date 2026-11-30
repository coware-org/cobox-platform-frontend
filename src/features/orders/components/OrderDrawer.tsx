import {
  Button, DataBoundary, DetailList, Drawer, DrawerSection, EmptyState, EntityLink, EntityName, Skeleton, StatusBadge,
} from '@/components/ui';
import { formatDateTime, formatWeight } from '@/lib/format';
import { mapView, type QueryView } from '@/lib/queryView';
import { orderLabel, routesUnavailable } from '../model/orderList';
import type { Order } from '../types';
import type { OrderDetailActions } from '../services/orderActions';
import { OrderTraceability } from './OrderTraceability';

type OrderDrawerProps = {
  orderId: string;
  /** La lista de la página: el detalle sale de la misma lista viva, con su ruta, conductor y vehículo. */
  view: QueryView<Order[]>;
  actions: (order: Order) => OrderDetailActions;
  pending: { ready: boolean; inTransit: boolean };
  onClose: () => void;
  onAssignRoute: (order: Order) => void;
  onMarkReady: (order: Order) => void;
  onMarkInTransit: (order: Order) => void;
  onComplete: (order: Order) => void;
  onRetry: () => void;
};

const notFound = <EmptyState variant="no-data" title="Orden no encontrada" description="La orden ya no está en la lista." />;

function Assignment({ order, unavailable }: { order: Order; unavailable: boolean }) {
  const { routeId, routeTitle, driverId, vehicleId } = order.assignment;
  if (unavailable) {
    return <p className="text-sm text-text-muted">No disponible: no se pudieron cargar las rutas.</p>;
  }
  if (!routeId) {
    return <p className="text-sm text-text-muted">Sin ruta: el conductor y el vehículo salen de la ruta asignada.</p>;
  }
  return (
    <DetailList items={[
      { label: 'Ruta', value: <EntityLink kind="route" id={routeId} label={routeTitle} /> },
      { label: 'Conductor', value: driverId ? <EntityLink kind="driver" id={driverId} /> : 'Sin conductor' },
      { label: 'Vehículo', value: vehicleId ? <EntityLink kind="vehicle" id={vehicleId} /> : 'Sin vehículo' },
    ]} />
  );
}

export function OrderDrawer({
  orderId, view, actions, pending, onClose, onAssignRoute, onMarkReady, onMarkInTransit, onComplete, onRetry,
}: OrderDrawerProps) {
  const orderView = mapView(view, (orders) => orders.find((order) => order.id === orderId) ?? null, (order) => order === null);
  const order = orderView.status === 'ok' ? orderView.data : null;
  const available = order ? actions(order) : null;
  const unavailable = routesUnavailable(view);

  return (
    <Drawer
      open
      title={order?.addressLine.trim() || (orderView.status === 'empty' ? 'Orden no encontrada' : 'Detalle de la orden')}
      subtitle={order ? (
        <div className="flex flex-wrap items-center gap-2">
          {orderLabel(order)}
          <StatusBadge domain="order.status" value={order.status} size="sm" />
        </div>
      ) : null}
      onClose={onClose}
      footer={order && available ? (
        <div className="flex flex-col gap-2">
          <Button
            className="w-full"
            variant={order.assignment.routeId ? 'secondary' : 'primary'}
            disabled={unavailable}
            onClick={() => onAssignRoute(order)}
          >
            {order.assignment.routeId ? 'Cambiar ruta' : 'Asignar ruta'}
          </Button>
          {available.canMarkReady ? (
            <Button className="w-full" disabled={pending.ready} onClick={() => onMarkReady(order)}>
              Marcar como lista para despacho
            </Button>
          ) : null}
          {available.canMarkInTransit ? (
            <Button className="w-full" disabled={pending.inTransit} onClick={() => onMarkInTransit(order)}>
              Iniciar tránsito
            </Button>
          ) : null}
          {available.canComplete ? (
            <Button className="w-full" onClick={() => onComplete(order)}>
              Confirmar entrega
            </Button>
          ) : null}
        </div>
      ) : null}
    >
      <DataBoundary
        view={orderView}
        what="la orden"
        skeleton={<Skeleton className="h-40" />}
        empty={notFound}
        onRetry={onRetry}
      >
        {(item) => !item ? notFound : (
          <div className="space-y-6">
            <DetailList items={[
              { label: 'Destino', value: [item.addressLine, item.city, item.postalCode].filter(Boolean).join(', ') },
              { label: 'Cliente', value: <EntityName kind="user" id={item.clientId} /> },
              { label: 'Peso', value: formatWeight(item.weightKg) },
              { label: 'Registrada', value: formatDateTime(item.createdAt) },
              { label: 'Instrucciones', value: item.notes?.trim() || 'Sin instrucciones' },
            ]} />
            <DrawerSection title="Asignación">
              <Assignment order={item} unavailable={unavailable} />
            </DrawerSection>
            <DrawerSection title="Trazabilidad">
              <OrderTraceability order={item} />
            </DrawerSection>
          </div>
        )}
      </DataBoundary>
    </Drawer>
  );
}
