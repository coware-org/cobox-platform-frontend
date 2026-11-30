import { useState } from 'react';
import { isAxiosError } from 'axios';
import {
  Button, DataBoundary, DetailList, Drawer, DrawerSection, EmptyState, EntityLink, EntityName, Skeleton, StatusBadge,
} from '@/components/ui';
import { formatDate, formatDistance, formatWeight } from '@/lib/format';
import { QUERY_REASONS, queryView } from '@/lib/queryView';
import { parseApiDate } from '@/utils/dates';
import { useVehicle, useVehicleHealth } from '../hooks';
import { vehicleName } from '../model/vehicleList';
import type { Vehicle, VehicleHealthOrderSummary, VehicleHealthResource } from '../types';

const HEALTH_LABELS = {
  maintenance: 'Mantenimiento',
  openMaintenanceOrders: 'Mantenimientos abiertos',
  maintenanceHistory: 'Historial reciente',
  maintenanceSchedule: 'Próximo mantenimiento',
};

function MaintenanceOrders({ orders, history = false }: { orders: VehicleHealthOrderSummary[]; history?: boolean }) {
  return (
    <ul className="divide-y divide-border">
      {orders.map((order) => (
        <li key={order.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
          <EntityLink kind="maintenanceOrder" id={order.id} />
          <StatusBadge domain="maintenance.type" value={order.maintenanceType} size="sm" />
          <StatusBadge domain="maintenance.status" value={order.status} size="sm" />
          {history ? (
            order.closingOdometer != null && <span>Odómetro {formatDistance(order.closingOdometer)}</span>
          ) : (
            <>
              <StatusBadge domain="maintenance.priority" value={order.priority} size="sm" />
              {order.technicianId != null ? <EntityName kind="user" id={order.technicianId} /> : null}
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

function VehicleHealth({ health }: { health: VehicleHealthResource }) {
  const [now] = useState(() => Date.now());
  const { openMaintenanceOrders, maintenanceSchedule, maintenanceHistory, degradedSections } = health;
  const unavailable = (section: keyof typeof HEALTH_LABELS) =>
    degradedSections?.some((item) => item.section === section || item.section === 'maintenance');
  const unavailableText = <p className="text-sm text-text-muted">No disponible</p>;

  return (
    <>
      <DrawerSection title={HEALTH_LABELS.openMaintenanceOrders}>
        {unavailable('openMaintenanceOrders') ? unavailableText : openMaintenanceOrders.length ? (
          <MaintenanceOrders orders={openMaintenanceOrders} />
        ) : <p className="text-sm text-text-muted">Sin mantenimientos abiertos</p>}
      </DrawerSection>
      <DrawerSection title={HEALTH_LABELS.maintenanceSchedule}>
        {unavailable('maintenanceSchedule') ? unavailableText : maintenanceSchedule?.length ? (
          <ul className="divide-y divide-border">
            {maintenanceSchedule.map((schedule) => {
              const next = parseApiDate(schedule.nextEvaluationAt);
              return (
                <li key={schedule.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                  {next ? formatDate(schedule.nextEvaluationAt) : 'Sin fecha'}
                  {next ? <span className="text-text-muted">{next.getTime() < now ? 'Vencido' : 'Programado'}</span> : null}
                  {schedule.status ? <StatusBadge domain="maintenance.plan" value={schedule.status} size="sm" /> : null}
                </li>
              );
            })}
          </ul>
        ) : <p className="text-sm text-text-muted">Sin programación registrada</p>}
      </DrawerSection>
      <DrawerSection title={HEALTH_LABELS.maintenanceHistory}>
        {unavailable('maintenanceHistory') ? unavailableText : maintenanceHistory.length ? (
          <MaintenanceOrders orders={maintenanceHistory.slice(0, 3)} history />
        ) : <p className="text-sm text-text-muted">Sin historial registrado</p>}
      </DrawerSection>
    </>
  );
}

export function VehicleDrawer({ vehicleId, onClose, onChangeStatus }: {
  vehicleId: string;
  onClose: () => void;
  onChangeStatus: (vehicle: Vehicle) => void;
}) {
  const vehicleQuery = useVehicle(vehicleId);
  const healthQuery = useVehicleHealth(vehicleId);
  const vehicle = vehicleQuery.data;
  const identity = vehicle ? vehicleName(vehicle) : null;
  const notFound = isAxiosError(vehicleQuery.error) && vehicleQuery.error.response?.status === 404;

  return (
    <Drawer
      open
      title={identity?.name ?? 'Detalle del vehículo'}
      subtitle={vehicle ? (
        <div className="flex flex-wrap items-center gap-2">
          {identity?.secondary}
          <StatusBadge domain="vehicle.status" value={vehicle.status} size="sm" />
        </div>
      ) : null}
      onClose={onClose}
      footer={vehicle ? (
        <Button className="w-full" disabled={vehicle.status === 'ON_ROUTE'} onClick={() => onChangeStatus(vehicle)}>
          Cambiar estado
        </Button>
      ) : null}
    >
      <DataBoundary
        view={queryView(vehicleQuery)}
        what="el vehículo"
        skeleton={<Skeleton className="h-28" />}
        empty={<EmptyState variant="no-data" title="Vehículo no encontrado" />}
        onRetry={() => void vehicleQuery.refetch()}
      >
        {(item) => <DetailList items={[{ label: 'Capacidad', value: formatWeight(item.capacityKg) }]} />}
      </DataBoundary>
      {notFound ? <p className="text-sm text-text-muted">El vehículo seleccionado ya no está disponible.</p> : null}
      {vehicle ? (
        <DrawerSection title="Salud del vehículo">
          <DataBoundary
            view={queryView(healthQuery, {
              degraded: (health) => (health.degradedSections ?? []).map(({ section }) => ({
                section: Object.hasOwn(HEALTH_LABELS, section) ? section : 'maintenance',
                reason: QUERY_REASONS.error,
              })),
            })}
            what="la salud del vehículo"
            skeleton={<Skeleton className="h-36" />}
            empty={<EmptyState variant="no-data" title="Sin datos de mantenimiento" />}
            sectionLabels={HEALTH_LABELS}
            onRetry={() => void healthQuery.refetch()}
          >
            {(health) => <div className="space-y-4"><VehicleHealth health={health} /></div>}
          </DataBoundary>
        </DrawerSection>
      ) : null}
    </Drawer>
  );
}
