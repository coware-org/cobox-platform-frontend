import { useState } from 'react';
import { isAxiosError } from 'axios';
import { Button, DataBoundary, DetailList, Drawer, DrawerSection, EmptyState, EntityLink, Skeleton, StatusBadge, useToast } from '@/components/ui';
import { AssignDriverToRouteDialog } from '@/features/routes/components';
import { useAssignDriverToRoute, useRoutes } from '@/features/routes/hooks';
import { assignableRoutesForDriver, canDriverTakeRoute } from '@/features/routes/services/routeAssignmentPlan';
import { validatePositiveId } from '@/features/routes/validations';
import { resolveEntityName, type UserSource } from '@/lib/domain/entities';
import { formatNumber } from '@/lib/format';
import { queryView } from '@/lib/queryView';
import { apiErrorMessage } from '@/lib/errors';
import { useDriver, useDriverRoutes } from '../hooks';
import type { DriverRoute } from '../types';
import { DriverInvitationActions } from './DriverInvitationActions';

function DriverRoutesList({ routes }: { routes: DriverRoute[] }) {
  return (
    <ul className="divide-y divide-border">
      {routes.map((route) => (
        <li key={route.id} className="space-y-1 py-3 first:pt-0">
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <EntityLink kind="route" id={route.id} label={route.title} />
            <StatusBadge domain="route.status" value={route.status} size="sm" />
          </div>
          {route.vehicleId !== null ? <EntityLink kind="vehicle" id={route.vehicleId} className="text-sm" /> : null}
          <p className="text-sm text-text-muted">
            {formatNumber(route.finishedOrderIds.length)}/{formatNumber(route.orderIds.length)} órdenes finalizadas
          </p>
        </li>
      ))}
    </ul>
  );
}

export function DriverDrawer({ driverId, users, onClose }: {
  driverId: string;
  users: UserSource[] | undefined;
  onClose: () => void;
}) {
  const [isAssignRouteOpen, setIsAssignRouteOpen] = useState(false);
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const driverQuery = useDriver(driverId);
  const routesQuery = useDriverRoutes(driverId);
  const allRoutesQuery = useRoutes();
  const assignDriverToRoute = useAssignDriverToRoute();
  const { toast } = useToast();

  const driver = driverQuery.data;
  const identity = driver ? resolveEntityName('driver', driverId, { drivers: [driver], users }) : null;
  const notFound = isAxiosError(driverQuery.error) && driverQuery.error.response?.status === 404;
  const assignableRoutes = assignableRoutesForDriver(allRoutesQuery.data ?? []);
  const canTakeRoute = driver ? canDriverTakeRoute(driver.status) : false;

  const openAssignRoute = () => {
    setSelectedRouteId(assignableRoutes[0]?.id ?? '');
    setIsAssignRouteOpen(true);
  };

  const closeAssignRoute = () => {
    setIsAssignRouteOpen(false);
    setSelectedRouteId('');
  };

  const handleAssignRoute = () => {
    if (!selectedRouteId) return;
    const validationError = validatePositiveId(selectedRouteId, 'La ruta');
    if (validationError) {
      toast({ title: validationError, type: 'error' });
      return;
    }
    assignDriverToRoute.mutate(
      { routeId: selectedRouteId, payload: { driverId } },
      {
        onSuccess: () => {
          closeAssignRoute();
          toast({ title: 'Ruta asignada al conductor', type: 'success' });
        },
        onError: (error) => toast({ title: apiErrorMessage(error, 'No se pudo asignar la ruta'), type: 'error' }),
      },
    );
  };

  return (
    <>
      <Drawer
        open
        title={identity?.name ?? (notFound ? 'Conductor no encontrado' : 'Detalle del conductor')}
        subtitle={driver ? (
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge domain="driver.status" value={driver.status} size="sm" />
            {driver.accountStatus ? <StatusBadge domain="driver.account" value={driver.accountStatus} size="sm" /> : null}
          </div>
        ) : null}
        onClose={onClose}
      >
        <DataBoundary
          view={queryView(driverQuery)}
          what="el conductor"
          skeleton={<Skeleton className="h-28" />}
          empty={<EmptyState variant="no-data" title="Conductor no encontrado" />}
          onRetry={() => void driverQuery.refetch()}
        >
          {(item) => (
            <DetailList items={[
              { label: 'Correo', value: identity?.secondary, hidden: !identity?.secondary },
              { label: 'Licencia', value: item.licenceNumber || '—' },
            ]} />
          )}
        </DataBoundary>

        {driver?.invitation ? (
          <DriverInvitationActions driverId={driverId} invitation={driver.invitation} onCancelled={onClose} />
        ) : null}

        {driver ? (
          <DrawerSection
            title="Rutas asignadas"
            actions={
              <Button
                variant="secondary"
                disabled={!canTakeRoute || allRoutesQuery.isLoading || assignableRoutes.length === 0}
                onClick={openAssignRoute}
              >
                Asignar ruta
              </Button>
            }
          >
            {!canTakeRoute ? (
              <p className="text-sm text-text-muted">Solo se puede asignar una ruta si el conductor está disponible.</p>
            ) : null}
            <DataBoundary
              view={queryView(routesQuery)}
              what="las rutas asignadas"
              skeleton={<Skeleton className="h-36" />}
              empty={<EmptyState variant="no-data" title="Sin rutas asignadas" />}
              onRetry={() => void routesQuery.refetch()}
            >
              {(routes) => <DriverRoutesList routes={routes} />}
            </DataBoundary>
          </DrawerSection>
        ) : null}
      </Drawer>

      {identity ? (
        <AssignDriverToRouteDialog
          open={isAssignRouteOpen}
          route={null}
          routes={assignableRoutes}
          selectedRouteId={selectedRouteId}
          drivers={[]}
          selectedDriverId={driverId}
          fixedDriverLabel={identity.name}
          isSubmitting={assignDriverToRoute.isPending}
          onSelectedRouteChange={setSelectedRouteId}
          onSelectedDriverChange={() => undefined}
          onClose={closeAssignRoute}
          onSubmit={handleAssignRoute}
        />
      ) : null}
    </>
  );
}
