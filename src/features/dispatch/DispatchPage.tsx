import { useState, type FormEvent } from 'react';
import { CircleCheck, Info, OctagonAlert } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button, Card, ConfirmDialog, DataBoundary, EmptyState, EntityLink, FormField, Input, PageHeader, Skeleton, StatusBadge, useToast,
} from '@/components/ui';
import { CreateRouteDialog, useCreateRoute, useRoute, type CreateRoutePayload } from '@/features/routes';
import { FOCUS_RING } from '@/components/ui/tone';
import { LimaDateTimeField } from '@/features/routes/components/LimaDateTimeField';
import { cn } from '@/utils';
import { AdministrativeCloseDialog } from '@/features/orders/components/AdministrativeCloseDialog';
import { apiErrorMessage } from '@/lib/errors';
import { formatDateTime, formatWeight } from '@/lib/format';
import { queryView } from '@/lib/queryView';
import { isFleetId, text, useUrlState } from '@/lib/urlState';
import { parseApiDate, parseLimaDateTimeInput, toLimaDateTimeInput } from '@/utils/dates';
import {
  applyDispatchAction, dispatchAvailabilityKey, loadDispatchAvailability,
  type DispatchAction, type DispatchRequest, type DispatchRoute, type Reason,
} from './availability';
import { DispatchSectionPanel } from './DispatchSectionPanel';

const DISPATCH_FILTERS = { date: text(), from: text(), to: text(), q: text(), available: text(), routeId: text() };

const SECTION_LABELS = {
  load: 'Peso de los pedidos',
  orders: 'Órdenes',
  'drivers.iam': 'Perfiles de conductores',
  'vehicles.load': 'Carga de los vehículos',
  'routes.load': 'Carga de las rutas',
};

function validWindow(from: string, to: string) {
  const start = parseLimaDateTimeInput(from);
  const end = parseLimaDateTimeInput(to);
  if (!start || !end || end <= start) return null;
  return { from: start.toISOString(), to: end.toISOString() };
}

function Reasons({ reasons }: { reasons: Reason[] }) {
  return reasons.length > 0 ? (
    <ul className="space-y-1 text-xs text-text-muted">
      {reasons.map((reason, index) => {
        const blocking = reason.blocking && reason.code !== 'TERMINAL';
        const Icon = blocking ? OctagonAlert : Info;
        return (
          <li key={reason.code + '-' + index} className={cn('flex gap-1.5', blocking && 'font-medium text-status-critical-fg')}>
            <Icon className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            <span>{blocking ? <span className="sr-only">Restricción. </span> : null}{reason.message}</span>
          </li>
        );
      })}
    </ul>
  ) : null;
}

function Availability({ available }: { available: boolean }) {
  return <span className={`text-xs font-semibold ${available ? 'text-status-ok-fg' : 'text-status-warning-fg'}`}>
    {available ? 'Disponible' : 'No disponible'}
  </span>;
}

function DispatchFilters({ from, to, q, onlyAvailable, onApply }: {
  from: string;
  to: string;
  q: string;
  onlyAvailable: boolean;
  onApply: (values: { from: string; to: string; q: string; available: string; routeId: string }) => void;
}) {
  const [error, setError] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const from = String(data.get('from'));
    const to = String(data.get('to'));
    if (!validWindow(from, to)) {
      setError(true);
      return;
    }
    setError(false);
    onApply({ from, to, q: String(data.get('q') ?? '').trim(), available: data.has('available') ? '1' : '', routeId: '' });
  }
  return (
    <Card className="p-4">
      <form onSubmit={submit} className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <LimaDateTimeField label="Desde (hora de Lima)" name="from" defaultValue={from} />
        <LimaDateTimeField label="Hasta (hora de Lima)" name="to" defaultValue={to}
          error={error ? 'El fin debe ser posterior al inicio.' : undefined} />
        <FormField label="Buscar">
          {(field) => <Input {...field} name="q" defaultValue={q} maxLength={200} />}
        </FormField>
        <div className="flex flex-wrap items-center gap-3 sm:mt-6">
          <label className="inline-flex min-h-6 items-center gap-2 text-sm text-text">
            <input type="checkbox" name="available" defaultChecked={onlyAvailable} className={cn('accent-brand', FOCUS_RING)} />
            Solo disponibles
          </label>
          <Button type="submit" variant="secondary">Consultar</Button>
        </div>
      </form>
    </Card>
  );
}

export function DispatchPage() {
  const [filters, setFilters] = useUrlState(DISPATCH_FILTERS);
  const [today] = useState(() => toLimaDateTimeInput(new Date()).slice(0, 10));
  const [creating, setCreating] = useState(false);
  const [confirming, setConfirming] = useState<DispatchAction | null>(null);
  const [closingOrder, setClosingOrder] = useState<{ routeId: string; orderId: string } | null>(null);
  const [awaitingByRoute, setAwaitingByRoute] = useState<Record<string, string[]>>({});
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const routeId = isFleetId(filters.routeId) ? filters.routeId : undefined;
  const awaitingDelivery = routeId ? awaitingByRoute[routeId] ?? [] : [];
  const selectedRoute = useRoute(routeId, awaitingDelivery);
  const route = selectedRoute.data;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(filters.date) && parseLimaDateTimeInput(`${filters.date}T08:00`)
    ? filters.date : today;
  const requestedFrom = filters.from || `${date}T08:00`;
  const requestedTo = filters.to || `${date}T18:00`;
  const requestedRange = validWindow(requestedFrom, requestedTo);
  const from = requestedRange ? requestedFrom : `${date}T08:00`;
  const to = requestedRange ? requestedTo : `${date}T18:00`;
  const range = requestedRange ?? validWindow(from, to)!;
  const routeStart = parseApiDate(route?.startedAt ?? route?.scheduledStart);
  const routeEnd = parseApiDate(route?.estimatedEnd);
  const planning = route && routeStart && routeEnd && routeStart < routeEnd
    && (route.status === 'PLANNED' || route.status === 'IN_PROGRESS') ? route : null;
  const request: DispatchRequest = {
    window: planning ? { from: routeStart!.toISOString(), to: routeEnd!.toISOString() } : range,
    routeId: planning ? Number(planning.id) : undefined,
    onlyAvailable: filters.available === '1',
    q: filters.q.trim() || undefined,
    limit: 12,
  };
  const requestKey = JSON.stringify(request);
  const availability = useQuery({
    queryKey: [...dispatchAvailabilityKey, request],
    queryFn: ({ signal }) => loadDispatchAvailability(request, signal),
  });
  const create = useCreateRoute();
  const assign = useMutation({
    mutationFn: ({ routeId, version, action }: { routeId: string; version: number; action: DispatchAction }) =>
      applyDispatchAction(routeId, version, action),
    onSuccess: (_, { action }) => {
      setConfirming(null);
      toast({ type: 'success', title: action.kind === 'prepare' ? 'Orden lista para despacho' : 'Plan actualizado' });
    },
    onError: (error) => {
      setConfirming(null);
      toast({ type: 'error', title: apiErrorMessage(error, 'No se pudo actualizar el plan') });
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: dispatchAvailabilityKey }),
        queryClient.invalidateQueries({ queryKey: ['routes', 'fleet'] }),
        queryClient.invalidateQueries({ queryKey: ['orders'] }),
        queryClient.invalidateQueries({ queryKey: ['vehicles', 'fleet'] }),
        queryClient.invalidateQueries({ queryKey: ['drivers'] }),
      ]);
    },
  });
  const canModify = planning?.version != null && !selectedRoute.isFetching && !selectedRoute.isError
    && !availability.isFetching && !availability.isError && !assign.isPending;

  function execute(action: DispatchAction) {
    if (!planning || planning.version == null || !canModify) return;
    assign.mutate({ routeId: planning.id, version: planning.version, action });
  }

  function selectRoute(item: Pick<DispatchRoute, 'id' | 'window'>) {
    const start = parseApiDate(item.window.from);
    const end = parseApiDate(item.window.to);
    setFilters({
      routeId: String(item.id),
      ...(start && end ? { from: toLimaDateTimeInput(start), to: toLimaDateTimeInput(end) } : {}),
    });
  }

  function createRoute(payload: CreateRoutePayload) {
    create.mutate(payload, {
      onSuccess: (item) => {
        setCreating(false);
        toast({ type: 'success', title: 'Ruta creada' });
        selectRoute({ id: Number(item.id), window: { from: item.scheduledStart, to: item.estimatedEnd } });
        void queryClient.invalidateQueries({ queryKey: dispatchAvailabilityKey });
      },
      onError: (error) => toast({ type: 'error', title: apiErrorMessage(error, 'No se pudo crear la ruta') }),
    });
  }

  function resourceAction(action: DispatchAction) {
    const current = action.kind === 'vehicle' ? planning?.vehicleId : planning?.driverId;
    if (current && Number(current) !== action.id) setConfirming(action);
    else execute(action);
  }

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Despacho" description="Planifica rutas y consulta los recursos de cada franja."
        actions={<Button onClick={() => setCreating(true)}>Crear ruta</Button>} />
      <DispatchFilters key={[from, to, filters.q, filters.available].join('|')} from={from} to={to}
        q={filters.q} onlyAvailable={request.onlyAvailable} onApply={setFilters} />
      {routeId ? (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-l-4 border-l-brand bg-brand-subtle p-3">
          <p className="text-sm text-text">
            {selectedRoute.isLoading ? 'Cargando ruta seleccionada…'
              : route ? <>Planificando <EntityLink kind="route" id={route.id} label={route.title} /></>
                : 'No se pudo consultar la ruta seleccionada.'}
            {route && !planning ? <span className="block text-text-muted">Esta ruta necesita una ventana válida y estar activa para asignar recursos.</span> : null}
          </p>
          <Button variant="secondary" onClick={() => setFilters({ routeId: '' })} disabled={assign.isPending}>Quitar selección</Button>
        </Card>
      ) : <p className="text-sm text-text-muted">Selecciona una ruta para asignarle órdenes, un vehículo y un conductor.</p>}
      <DataBoundary view={queryView(availability, { degraded: (data) => data.degradedSections })}
        what="la disponibilidad" sectionLabels={SECTION_LABELS}
        skeleton={<Skeleton className="h-48" />}
        empty={<EmptyState variant="no-data" title="Sin datos de despacho" />}
        onRetry={() => void availability.refetch()}>
        {(data) => (
          <div className="grid min-w-0 items-start gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <DispatchSectionPanel key={`orders-${requestKey}`} title="Órdenes" section="ORDERS"
              request={request} firstPage={data.orders} getPage={(response) => response.orders} renderItem={(item) => (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 wrap-anywhere">
                    <EntityLink kind="order" id={String(item.id)} label={`Orden ${item.id}`} />
                    <StatusBadge domain="order.status" value={item.status} size="sm" />
                  </div>
                  <p className="text-xs text-text-muted">{formatWeight(item.weightKg)}
                    {item.currentRouteId != null ? <> · <EntityLink kind="route" id={String(item.currentRouteId)}
                      label={item.currentRouteId === request.routeId ? 'En esta ruta' : `Ruta ${item.currentRouteId}`} /></> : null}
                  </p>
                  <Reasons reasons={item.reasons} />
                  {awaitingDelivery.includes(String(item.id)) && !route?.finishedOrderIds.includes(String(item.id)) ? (
                    <p className="text-xs text-text-muted">Sincronizando entrega</p>
                  ) : route?.status === 'IN_PROGRESS' && item.currentRouteId === Number(route.id)
                      && (item.status === 'READY_FOR_DISPATCH' || item.status === 'IN_TRANSIT')
                      && !route.finishedOrderIds.includes(String(item.id)) ? (
                    <Button variant="secondary"
                      aria-label={`Marcar entregada la orden ${item.id}`}
                      onClick={() => setClosingOrder({ routeId: route.id, orderId: String(item.id) })}>
                      Marcar entregada
                    </Button>
                  ) : null}
                  {planning && item.assignable && item.currentRouteId == null ? (
                    item.status === 'READY_FOR_DISPATCH' ? (
                      <Button variant="secondary" disabled={!canModify} onClick={() => execute({ kind: 'order', id: item.id, label: `Orden ${item.id}` })}>
                        Añadir a la ruta
                      </Button>
                    ) : item.reasons.some(({ code }) => code === 'NEEDS_READY_MARK') ? (
                      <Button variant="secondary" disabled={!canModify} onClick={() => execute({ kind: 'prepare', id: item.id, label: `Orden ${item.id}` })}>
                        Marcar lista
                      </Button>
                    ) : null
                  ) : null}
                </>
              )} />
            <DispatchSectionPanel key={`routes-${requestKey}`} title="Rutas" section="ROUTES"
              selectedId={routeId ? Number(routeId) : undefined} request={request} firstPage={data.routes} getPage={(response) => response.routes} renderItem={(item) => (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 wrap-anywhere">
                    <EntityLink kind="route" id={String(item.id)} label={item.title ?? `Ruta ${item.id}`} />
                    <StatusBadge domain="route.status" value={item.status} size="sm" />
                  </div>
                  <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs tabular-nums">
                    <dt className="text-text-muted">Inicio</dt>
                    <dd>{formatDateTime(item.window.from)}</dd>
                    <dt className="text-text-muted">Fin</dt>
                    <dd>{formatDateTime(item.window.to)}</dd>
                    <dt className="text-text-muted">Carga</dt>
                    <dd className="font-medium">{formatWeight(item.loadKg)}</dd>
                    <dt className="text-text-muted">Capacidad libre</dt>
                    <dd className="font-medium">{formatWeight(item.remainingKg)}</dd>
                  </dl>
                  <div className="flex flex-wrap gap-2 text-xs text-text-muted">
                    {item.vehicleId == null ? 'Sin vehículo' : <EntityLink kind="vehicle" id={String(item.vehicleId)} />}
                    {item.driverId == null ? 'Sin conductor' : <EntityLink kind="driver" id={String(item.driverId)} />}
                  </div>
                  <Reasons reasons={item.reasons} />
                  {String(item.id) === routeId ? <p className="flex items-center gap-1.5 text-xs font-semibold text-brand">
                    <CircleCheck className="size-3.5" aria-hidden="true" />
                    Ruta seleccionada
                  </p> :
                    item.status === 'PLANNED' || item.status === 'IN_PROGRESS' ? (
                      <Button variant="secondary" onClick={() => selectRoute(item)} disabled={assign.isPending}
                        aria-label={`Planificar ${item.title ?? `ruta ${item.id}`}`}>Planificar</Button>
                    ) : null}
                </>
              )} />
            <div className="grid min-w-0 gap-4 md:col-span-2 md:grid-cols-2 lg:col-span-1 lg:grid-cols-1 xl:contents">
              <DispatchSectionPanel key={`vehicles-${requestKey}`} title="Vehículos" section="VEHICLES"
                request={request} firstPage={data.vehicles} getPage={(response) => response.vehicles} renderItem={(item) => (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 wrap-anywhere">
                      <EntityLink kind="vehicle" id={String(item.id)} label={item.plateNumber ?? `Vehículo ${item.id}`} />
                      <Availability available={item.available} />
                    </div>
                    <p className="text-xs text-text-muted">Capacidad {formatWeight(item.capacityKg)}</p>
                    <Reasons reasons={item.reasons} />
                    {planning && item.available && Number(planning.vehicleId) !== item.id ? (
                      <Button variant="secondary" disabled={!canModify}
                        aria-label={`Asignar vehículo ${item.plateNumber ?? item.id}`} onClick={() => resourceAction({
                        kind: 'vehicle', id: item.id, label: item.plateNumber ?? `vehículo ${item.id}`,
                      })}>Asignar vehículo</Button>
                    ) : null}
                  </>
                )} />
              <DispatchSectionPanel key={`drivers-${requestKey}`} title="Conductores" section="DRIVERS"
                request={request} firstPage={data.drivers} getPage={(response) => response.drivers} renderItem={(item) => {
                  const name = item.fullName || item.email || `Conductor ${item.id}`;
                  return <>
                    <div className="flex flex-wrap items-center justify-between gap-2 wrap-anywhere">
                      <EntityLink kind="driver" id={String(item.id)} label={name} />
                      <Availability available={item.available} />
                    </div>
                    <Reasons reasons={item.reasons} />
                    {planning && item.available && Number(planning.driverId) !== item.id ? (
                      <Button variant="secondary" disabled={!canModify}
                        aria-label={`Asignar conductor ${name}`} onClick={() => resourceAction({
                        kind: 'driver', id: item.id, label: name,
                      })}>Asignar conductor</Button>
                    ) : null}
                  </>;
                }} />
            </div>
          </div>
        )}
      </DataBoundary>
      <CreateRouteDialog open={creating} isSubmitting={create.isPending} initialWindow={{ from, to }}
        onClose={() => setCreating(false)} onSubmit={createRoute} />
      {confirming ? (
        <ConfirmDialog open title={confirming.kind === 'vehicle' ? 'Reemplazar vehículo' : 'Reemplazar conductor'}
          body={`La ruta quedará asignada a ${confirming.label}.`} confirmLabel="Confirmar reemplazo"
          pending={assign.isPending} onClose={() => { if (!assign.isPending) setConfirming(null); }}
          onConfirm={() => execute(confirming)} />
      ) : null}
      {closingOrder ? (
        <AdministrativeCloseDialog key={closingOrder.orderId} orderId={closingOrder.orderId}
          onClose={() => setClosingOrder(null)}
          onAccepted={(orderId) => {
            setAwaitingByRoute((previous) => ({
              ...previous, [closingOrder.routeId]: [...(previous[closingOrder.routeId] ?? []), orderId],
            }));
            setClosingOrder(null);
          }} />
      ) : null}
    </section>
  );
}
