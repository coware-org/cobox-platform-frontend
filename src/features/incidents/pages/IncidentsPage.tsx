import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createColumnHelper } from '@tanstack/react-table';
import { Plus, RefreshCw, Search, X } from 'lucide-react';
import {
  Button,
  DataTable,
  EmptyState,
  EntityLink,
  EntityName,
  Input,
  KpiCard,
  KpiGrid,
  PageHeader,
  Select,
  StatusBadge,
  useToast,
  type EmptyStateProps,
} from '@/components/ui';
import { incidentTypeLabel, TERMS } from '@/lib/domain/glossary';
import { statusSpec } from '@/lib/domain/statuses';
import { formatDateTime, formatRelative } from '@/lib/format';
import { mapView, measuredFrom, queryView, type QueryView } from '@/lib/queryView';
import { enumList, enumValue, int, sort, text, useUrlDetail, useUrlState } from '@/lib/urlState';
import { cn } from '@/utils';
import { apiErrorMessage } from '@/utils/apiError';
import { CreateIncidentDialog, IncidentDetailDrawer } from '../components';
import { useCreateIncident, useIncidentBySourceAlert, useIncidents } from '../hooks';
import {
  compareByReportedAt,
  compareByStatusOrder,
  filterIncidents,
  hasExtraFilters,
  incidentCounts,
  incidentStatusFilter,
  INCIDENT_SEVERITIES,
  RESPONSIBLE_FILTERS,
  STATUS_FILTERS,
  type IncidentStatusFilter,
} from '../model/incidentList';
import type { CreateIncidentPayload, Incident, IncidentSeverity } from '../types';

const PAGE_SIZES = [10, 20, 50] as const;

/**
 * La vista de la lista en la URL (R10): por defecto, los activos por severidad y antigüedad. El
 * incidente abierto va aparte, en `?incidentId=` (`useUrlDetail`).
 */
const INCIDENTS_URL = {
  status: incidentStatusFilter(),
  severity: enumList(INCIDENT_SEVERITIES),
  responsible: enumValue(RESPONSIBLE_FILTERS, { default: 'any' }),
  q: text(),
  sort: sort(['severity', 'status', 'reportedAt'], { default: 'severity:desc,reportedAt:asc' }),
  page: int({ default: 1, min: 1 }),
  size: int({ default: 20, min: 5, max: 100 }),
};

const STATUS_LABELS: Record<IncidentStatusFilter, string> = {
  active: 'Activos',
  all: 'Todos',
  OPEN: 'Abiertos',
  ESCALATED: 'Escalados',
  IN_PROGRESS: 'En curso',
  RESOLVED: 'Resueltos',
  CLOSED: 'Cerrados',
};

const listOptions = { isEmpty: (data: Incident[]) => data.length === 0 };

const columnHelper = createColumnHelper<Incident>();

function Truncated({ text: value, className }: { text: string; className?: string }) {
  return (
    <span className={cn('block truncate', className)} title={value}>
      {value}
    </span>
  );
}

/**
 * Columnas de la lista (U31). Las de texto se recortan a su ancho mínimo, con el texto completo en
 * `title`: el ancho de la tabla es la suma de los mínimos y cabe de 1024 a 1920 px sin scroll
 * (`tests/ux-incidents-closing.test.mjs`). El tipo se queda el resto.
 */
const columns = [
  columnHelper.accessor('severity', {
    header: 'Severidad',
    cell: (info) => <StatusBadge domain="incident.severity" value={info.getValue()} size="sm" />,
    sortingFn: (left, right) => compareByStatusOrder('incident.severity', left.original.severity, right.original.severity),
    sortDescFirst: true,
    meta: { priority: 1, minWidth: '6rem' },
  }),
  columnHelper.accessor('status', {
    header: 'Estado',
    cell: (info) => <StatusBadge domain="incident.status" value={info.getValue()} size="sm" />,
    sortingFn: (left, right) => compareByStatusOrder('incident.status', left.original.status, right.original.status),
    sortDescFirst: true,
    meta: { priority: 1, minWidth: '7.5rem' },
  }),
  columnHelper.accessor((incident) => incidentTypeLabel(incident.type), {
    id: 'type',
    header: 'Tipo',
    cell: (info) => <Truncated text={info.getValue()} className="font-medium" />,
    enableSorting: false,
    meta: { priority: 1, minWidth: '10rem', grow: true },
  }),
  columnHelper.accessor('reportedAt', {
    header: 'Antigüedad',
    cell: (info) => {
      const relative = formatRelative(info.getValue());
      return (
        <time dateTime={info.getValue()} title={relative.title} className="whitespace-nowrap text-text-muted">
          {relative.text}
        </time>
      );
    },
    sortingFn: (left, right) => compareByReportedAt(left.original.reportedAt, right.original.reportedAt),
    meta: { priority: 1, minWidth: '6rem' },
  }),
  columnHelper.accessor('driverId', {
    id: 'driver',
    header: TERMS.driver.one,
    cell: (info) => <EntityLink kind="driver" id={info.getValue()} className="block max-w-[9rem] truncate" />,
    enableSorting: false,
    meta: { priority: 2, minWidth: '9rem' },
  }),
  columnHelper.accessor('responsibleUserId', {
    id: 'responsible',
    header: TERMS.responsible.one,
    cell: (info) =>
      info.getValue() ? (
        <EntityName kind="user" id={info.getValue()} className="block max-w-[9rem] truncate" />
      ) : (
        <span className="text-text-muted">{TERMS.responsible.none}</span>
      ),
    enableSorting: false,
    meta: { priority: 2, minWidth: '9rem' },
  }),
  columnHelper.accessor((incident) => formatDateTime(incident.reportedAt), {
    id: 'date',
    header: 'Fecha',
    cell: (info) => <span className="whitespace-nowrap">{info.getValue()}</span>,
    enableSorting: false,
    meta: { priority: 3, minWidth: '8.5rem' },
  }),
  columnHelper.accessor('routeId', {
    id: 'route',
    header: TERMS.route.one,
    cell: (info) => <EntityLink kind="route" id={info.getValue()} className="block max-w-[9rem] truncate" />,
    enableSorting: false,
    meta: { priority: 3, minWidth: '9rem' },
  }),
  columnHelper.accessor('sourceType', {
    id: 'source',
    header: 'Origen',
    cell: (info) => <StatusBadge domain="incident.source" value={info.getValue()} size="sm" withIcon={false} />,
    enableSorting: false,
    meta: { priority: 3, minWidth: '6rem' },
  }),
];

/** Lo que dice la lista vacía: "nada pendiente" solo si de verdad se miró lo pendiente. */
function emptyFor(status: IncidentStatusFilter, filtered: boolean, clearFilters: () => void): EmptyStateProps {
  if (filtered) return { variant: 'filtered', action: { onClick: clearFilters } };
  if (status === 'active') {
    return { variant: 'clear', title: 'Ningún incidente activo', description: 'No hay nada pendiente de atender.' };
  }
  if (status === 'all') {
    return { variant: 'no-data', title: 'Sin incidentes aún', description: 'Aparecerán aquí cuando los reporte un conductor, la IA o el equipo.' };
  }
  return { variant: 'no-data', title: `Ningún incidente ${statusSpec('incident.status', status).label.toLowerCase()}` };
}

function SeverityFilter({ value, onChange }: { value: IncidentSeverity[]; onChange: (next: IncidentSeverity[]) => void }) {
  return (
    <fieldset className="flex flex-wrap items-center gap-2">
      <legend className="sr-only">Filtrar por severidad</legend>
      <span aria-hidden="true" className="text-sm font-medium text-text-muted">
        Severidad
      </span>
      {INCIDENT_SEVERITIES.map((severity) => {
        const pressed = value.includes(severity);
        return (
          <button
            key={severity}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(pressed ? value.filter((item) => item !== severity) : [...value, severity])}
            className={cn(
              'inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
              pressed ? 'border-brand bg-brand-subtle text-brand' : 'border-border-control bg-surface text-text hover:bg-surface-muted',
            )}
          >
            {statusSpec('incident.severity', severity).label}
          </button>
        );
      })}
    </fieldset>
  );
}

/**
 * El filtro "Sin responsable" solo llega por enlace (K3 del dashboard de atención): se ve mientras
 * está puesto y se quita con un clic. Sin él, la barra de filtros no cambia.
 */
function ResponsibleFilterChip({ onClear }: { onClear: () => void }) {
  return (
    <button
      type="button"
      data-filter="responsible"
      aria-pressed="true"
      onClick={onClear}
      title="Quitar el filtro"
      className={cn(
        'inline-flex h-8 items-center gap-1 rounded-full border border-brand bg-brand-subtle px-3 text-xs font-medium text-brand',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
      )}
    >
      {TERMS.responsible.none}
      <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    </button>
  );
}

/**
 * Búsqueda escrita en la URL. El borrador es local para poder teclear espacios (la URL los recorta)
 * y se reinicia si la URL cambia desde fuera (un KPI, "Limpiar filtros").
 */
function SearchBox({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const [draft, setDraft] = useState(value);
  const [synced, setSynced] = useState(value);
  if (value !== synced) {
    setSynced(value);
    if (value !== draft.trim()) setDraft(value);
  }
  return (
    <div className="relative w-full sm:w-72">
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
      <Input
        type="search"
        aria-label="Buscar incidentes por tipo, descripción o identificador"
        placeholder="Buscar por tipo o descripción"
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          onChange(event.target.value);
        }}
        className="pl-9"
      />
    </div>
  );
}

/**
 * Incidentes (ux-foundations PR 6): los reportados por los conductores, la IA y el equipo. Por
 * defecto, los activos por severidad y antigüedad; los filtros, el orden, la página y el incidente
 * abierto viven en la URL. Sin red o con el servicio caído, "No disponible", nunca 0 (U02).
 */
export function IncidentsPage() {
  const [filters, setFilters] = useUrlState(INCIDENTS_URL);
  const detail = useUrlDetail('incidentId');
  const [searchParams, setSearchParams] = useSearchParams();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const { toast } = useToast();

  const incidentsQuery = useIncidents();
  const createIncidentMutation = useCreateIncident();
  const view = queryView(incidentsQuery, listOptions);
  const rowsView: QueryView<Incident[]> = mapView(view, (data) => filterIncidents(data, filters));
  const countsView = mapView(view, (data) => incidentCounts(data), () => false);

  // Enlaces anteriores: `?sourceAlertId=` se resuelve al incidente originado por esa alerta y pasa a
  // ser `?incidentId=`, con `replace`, para que cerrar el detalle no lo vuelva a abrir.
  const sourceAlertId = detail.id ? null : searchParams.get('sourceAlertId');
  const bySourceAlert = useIncidentBySourceAlert(sourceAlertId);
  const sourceIncidentId = bySourceAlert.data?.incidentId ?? null;
  useEffect(() => {
    if (!sourceAlertId || !sourceIncidentId) return;
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete('sourceAlertId');
        next.set('incidentId', sourceIncidentId);
        return next;
      },
      { replace: true },
    );
  }, [sourceAlertId, sourceIncidentId, setSearchParams]);

  const selected = detail.id ? ((incidentsQuery.data ?? []).find((incident) => incident.incidentId === detail.id) ?? null) : null;
  const counts = countsView.status === 'ok' ? countsView.data : null;
  const filtered = hasExtraFilters(filters);
  const emptyProps = emptyFor(filters.status, filtered, () => setFilters({ severity: [], q: '', responsible: 'any' }));

  const handleCreateSubmit = (payload: CreateIncidentPayload) => {
    createIncidentMutation.mutate(payload, {
      onSuccess: () => {
        setIsCreateOpen(false);
        toast({ title: 'Incidente reportado', type: 'success' });
      },
      onError: (error: unknown) => {
        toast({ title: apiErrorMessage(error, 'No se pudo reportar el incidente'), type: 'error' });
      },
    });
  };

  const severityKpi = (severity: IncidentSeverity) => {
    const label = statusSpec('incident.severity', severity).label.toLowerCase();
    return (
      <KpiCard
        key={severity}
        id={severity.toLowerCase()}
        title={`Severidad ${label}`}
        value={measuredFrom(countsView, (data) => data.bySeverity[severity])}
        tone={(n) => (n > 0 ? statusSpec('incident.severity', severity).tone : 'ok')}
        detail="Activos"
        href={`/incidents?severity=${severity}`}
      />
    );
  };

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title={TERMS.incident.many}
        description="Lo que reportan los conductores, la IA y el equipo, hasta que quede resuelto"
        actions={
          <>
            <Button variant="secondary" onClick={() => void incidentsQuery.refetch()} disabled={incidentsQuery.isFetching}>
              <RefreshCw className={cn('h-4 w-4', incidentsQuery.isFetching && 'animate-spin')} aria-hidden="true" />
              Refrescar
            </Button>
            <Button onClick={() => setIsCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Reportar incidente
            </Button>
          </>
        }
      />

      <KpiGrid>
        <KpiCard
          id="active"
          title="Activos"
          value={measuredFrom(countsView, (data) => data.active)}
          tone={(n) => (n > 0 ? 'warning' : 'ok')}
          detail={counts?.oldestActiveReportedAt ? `El más antiguo, ${formatRelative(counts.oldestActiveReportedAt).text}` : 'Abiertos, escalados o en curso'}
          href="/incidents"
        />
        {INCIDENT_SEVERITIES.map(severityKpi)}
      </KpiGrid>

      <section aria-labelledby="incidents-list-title" className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <h2 id="incidents-list-title" className="text-base font-semibold text-text">
            Lista
          </h2>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <SearchBox value={filters.q} onChange={(q) => setFilters({ q })} />
            <div className="flex items-center gap-2">
              <label htmlFor="incidents-status" className="text-sm font-medium text-text-muted">
                Estado
              </label>
              <Select
                id="incidents-status"
                value={filters.status}
                onChange={(event) => setFilters({ status: event.target.value as IncidentStatusFilter })}
                className="w-36"
              >
                {STATUS_FILTERS.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ))}
              </Select>
            </div>
            <SeverityFilter value={filters.severity} onChange={(severity) => setFilters({ severity })} />
            {filters.responsible === 'none' ? <ResponsibleFilterChip onClear={() => setFilters({ responsible: 'any' })} /> : null}
          </div>
        </div>

        <DataTable
          caption={`Incidentes: ${STATUS_LABELS[filters.status].toLowerCase()}`}
          what="los incidentes"
          view={rowsView}
          columns={columns}
          getRowId={(incident) => incident.incidentId}
          sort={{ value: filters.sort, onChange: (next) => setFilters({ sort: next }) }}
          pagination={{
            pageIndex: filters.page - 1,
            pageSize: filters.size,
            pageSizeOptions: PAGE_SIZES,
            mode: 'client',
            onChange: ({ pageIndex, pageSize }) => setFilters({ page: pageIndex + 1, size: pageSize }),
          }}
          onRowOpen={(incident) => detail.open(incident.incidentId)}
          rowLabel={(incident) =>
            `Abrir incidente: ${incidentTypeLabel(incident.type)}, severidad ${statusSpec('incident.severity', incident.severity).label.toLowerCase()}`
          }
          selectedRowId={detail.id}
          empty={<EmptyState {...emptyProps} />}
          onRetry={() => void incidentsQuery.refetch()}
          density="compact"
        />
      </section>

      {detail.id ? <IncidentDetailDrawer incidentId={detail.id} fallbackIncident={selected} onClose={detail.close} /> : null}

      <CreateIncidentDialog
        open={isCreateOpen}
        isSubmitting={createIncidentMutation.isPending}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleCreateSubmit}
      />
    </section>
  );
}
