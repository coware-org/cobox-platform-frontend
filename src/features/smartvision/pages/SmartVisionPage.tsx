import { createColumnHelper } from '@tanstack/react-table';
import { RefreshCw } from 'lucide-react';
import {
  Button,
  DataBoundary,
  DataTable,
  EmptyState,
  KpiCard,
  KpiGrid,
  PageHeader,
  Select,
  StatusBadge,
  type EmptyStateProps,
} from '@/components/ui';
import { AlertDetailDrawer } from '@/features/alerts/components';
import { useAlerts } from '@/features/alerts/hooks';
import { alertContextLabels } from '@/features/alerts/services/alertDetailState';
import type { Alert, AlertSeverity, AlertsSummary } from '@/features/alerts/types';
import { statusSpec } from '@/lib/domain/statuses';
import { formatRelative } from '@/lib/format';
import { mapView, measuredFrom, queryView, type QueryView } from '@/lib/queryView';
import { enumList, enumValue, int, sort, useUrlDetail, useUrlState } from '@/lib/urlState';
import { cn } from '@/utils';
import { alertTypeLabel } from '@/utils/smartvisionLabels';
import { CategoryProgress } from '../components';
import {
  ALERT_SEVERITIES,
  buildCategories,
  compareByCreatedAt,
  compareByStatusOrder,
  filterBySeverity,
  HIGH_SEVERITIES,
  inboxCounts,
} from '../model/inbox';

const STATUS_FILTERS = ['OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'all'] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];
const PAGE_SIZES = [10, 20, 50] as const;

/**
 * La vista de la bandeja en la URL (R10): por defecto, las abiertas por severidad y antigüedad
 * (R10.4). La campana de la barra superior enlaza a `?status=OPEN`.
 */
const INBOX_URL = {
  status: enumValue(STATUS_FILTERS, { default: 'OPEN' }),
  severity: enumList(ALERT_SEVERITIES),
  sort: sort(['severity', 'status', 'createdAt'], { default: 'severity:desc,createdAt:asc' }),
  page: int({ default: 1, min: 1 }),
  size: int({ default: 20, min: 5, max: 100 }),
};

const STATUS_LABELS: Record<StatusFilter, string> = {
  OPEN: 'Abiertas',
  ACKNOWLEDGED: 'Reconocidas',
  RESOLVED: 'Resueltas',
  all: 'Todas',
};

/** Secciones que el BFF puede no componer; sus datos salen "—" con el motivo. */
const SECTION_LABELS: Record<string, string> = {
  context: 'Conductor, vehículo, ruta y orden',
  fleet: 'Vehículos y rutas',
  iam: 'Nombres de conductores',
  orders: 'Órdenes',
  'smartvision.analysis': 'Análisis de la evidencia',
  incident: 'Incidente vinculado',
};

const summaryOptions = {
  isEmpty: (data: AlertsSummary) => data.alerts.length === 0,
  degraded: (data: AlertsSummary) => data.degradedSections,
};

const columnHelper = createColumnHelper<Alert>();

function typeLabel(alert: Alert): string {
  return alert.type ? alertTypeLabel(alert.type, alert.message, alert.messageCode) : (alert.analysisSummary ?? 'Sin categoría');
}

function Truncated({ text, className }: { text: string; className?: string }) {
  return (
    <span className={cn('block truncate', className)} title={text}>
      {text}
    </span>
  );
}

/**
 * Columnas de la bandeja. Las de texto se recortan a su ancho mínimo (`max-w` igual a `minWidth`,
 * con el texto completo en `title`): así el ancho de la tabla es la suma de los mínimos y cabe a
 * 1024, 1280 y 1440 px sin scroll (`tests/ux-smartvision-closing.test.mjs`). El tipo se queda el resto.
 */
const columns = [
  columnHelper.accessor('severity', {
    header: 'Severidad',
    cell: (info) => <StatusBadge domain="alert.severity" value={info.getValue()} size="sm" />,
    sortingFn: (left, right) => compareByStatusOrder('alert.severity', left.original.severity, right.original.severity),
    sortDescFirst: true,
    meta: { priority: 1, minWidth: '6rem' },
  }),
  columnHelper.accessor('status', {
    header: 'Estado',
    cell: (info) => <StatusBadge domain="alert.status" value={info.getValue()} size="sm" />,
    sortingFn: (left, right) => compareByStatusOrder('alert.status', left.original.status, right.original.status),
    sortDescFirst: true,
    meta: { priority: 1, minWidth: '7.5rem' },
  }),
  columnHelper.accessor((alert) => typeLabel(alert), {
    id: 'type',
    header: 'Tipo',
    cell: (info) => <Truncated text={info.getValue()} className="font-medium" />,
    enableSorting: false,
    meta: { priority: 1, minWidth: '12rem', grow: true },
  }),
  columnHelper.accessor('createdAt', {
    header: 'Recibida',
    cell: (info) => {
      const relative = formatRelative(info.getValue());
      return (
        <time dateTime={info.getValue()} title={relative.title} className="whitespace-nowrap text-text-muted">
          {relative.text}
        </time>
      );
    },
    sortingFn: (left, right) => compareByCreatedAt(left.original.createdAt, right.original.createdAt),
    meta: { priority: 1, minWidth: '6rem' },
  }),
  columnHelper.accessor((alert) => alertContextLabels(alert).vehicle, {
    id: 'vehicle',
    header: 'Vehículo',
    cell: (info) => <Truncated text={info.getValue()} className="max-w-[5.5rem]" />,
    enableSorting: false,
    meta: { priority: 2, minWidth: '5.5rem' },
  }),
  columnHelper.accessor((alert) => alertContextLabels(alert).driver, {
    id: 'driver',
    header: 'Conductor',
    cell: (info) => <Truncated text={info.getValue()} className="max-w-[9rem]" />,
    enableSorting: false,
    meta: { priority: 2, minWidth: '9rem' },
  }),
  columnHelper.accessor((alert) => alertContextLabels(alert).route, {
    id: 'route',
    header: 'Ruta',
    cell: (info) => <Truncated text={info.getValue()} className="max-w-[9rem]" />,
    enableSorting: false,
    meta: { priority: 3, minWidth: '9rem' },
  }),
  columnHelper.accessor((alert) => alertContextLabels(alert).order, {
    id: 'order',
    header: 'Orden',
    cell: (info) => <Truncated text={info.getValue()} className="max-w-[10rem]" />,
    enableSorting: false,
    meta: { priority: 3, minWidth: '10rem' },
  }),
];

/** Lo que dice la lista vacía: "nada pendiente" solo si de verdad se miró lo pendiente. */
function emptyFor(status: StatusFilter, filtered: boolean, clearFilters: () => void): EmptyStateProps {
  if (filtered) return { variant: 'filtered', action: { onClick: clearFilters } };
  if (status === 'OPEN') {
    return { variant: 'clear', title: 'Ninguna alerta abierta', description: 'La IA no tiene nada pendiente de revisar.' };
  }
  if (status === 'ACKNOWLEDGED') {
    return { variant: 'no-data', title: 'Ninguna alerta reconocida sin resolver' };
  }
  if (status === 'RESOLVED') return { variant: 'no-data', title: 'Ninguna alerta resuelta aún' };
  return { variant: 'no-data', title: 'Sin alertas aún', description: 'Aparecerán aquí cuando la IA detecte algo en una evidencia.' };
}

function SeverityFilter({ value, onChange }: { value: AlertSeverity[]; onChange: (next: AlertSeverity[]) => void }) {
  return (
    <fieldset className="flex flex-wrap items-center gap-2">
      <legend className="sr-only">Filtrar por severidad</legend>
      <span aria-hidden="true" className="text-sm font-medium text-text-muted">
        Severidad
      </span>
      {ALERT_SEVERITIES.map((severity) => {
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
            {statusSpec('alert.severity', severity).label}
          </button>
        );
      })}
    </fieldset>
  );
}

function CategoriesSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="h-10 animate-pulse rounded-md bg-surface-muted" />
      ))}
    </div>
  );
}

/**
 * Bandeja de Alertas IA (ux-foundations PR 4): las alertas que la IA levantó sobre las evidencias.
 * Por defecto, las abiertas por severidad y antigüedad; los filtros, el orden, la página y la
 * alerta abierta viven en la URL. Sin red o con el BFF caído, "No disponible", nunca 0 (U02).
 */
export function SmartVisionPage() {
  const [filters, setFilters] = useUrlState(INBOX_URL);
  const detail = useUrlDetail('alertId');
  const statusParam = filters.status === 'all' ? undefined : filters.status;

  // Los KPI y la distribución, sobre todas las alertas; la lista, sobre el estado elegido.
  const allQuery = useAlerts();
  const listQuery = useAlerts(statusParam);
  const allView = queryView(allQuery, summaryOptions);
  const listView = queryView(listQuery, summaryOptions);

  const severity = filters.severity;
  const rowsView: QueryView<Alert[]> = mapView(listView, (data) => filterBySeverity(data.alerts, severity));
  const countsView = mapView(allView, (data) => inboxCounts(data.alerts), () => false);
  const categoriesView = mapView(allView, (data) => buildCategories(data.alerts));

  const refreshing = allQuery.isFetching || listQuery.isFetching;
  const refresh = () => {
    void allQuery.refetch();
    void listQuery.refetch();
  };

  const selected =
    detail.id === null
      ? null
      : ((listQuery.data?.alerts ?? []).find((alert) => alert.alertId === detail.id) ??
        (allQuery.data?.alerts ?? []).find((alert) => alert.alertId === detail.id) ??
        null);

  const latest = countsView.status === 'ok' ? countsView.data.latestCreatedAt : null;
  const oldestOpen = countsView.status === 'ok' ? countsView.data.oldestOpenCreatedAt : null;
  const filtered = severity.length > 0;
  const emptyProps = emptyFor(filters.status, filtered, () => setFilters({ severity: [] }));

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Alertas IA"
        description="Lo que la IA detectó en las evidencias y necesita tu revisión"
        actions={
          <Button variant="secondary" onClick={refresh} disabled={refreshing}>
            <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} aria-hidden="true" />
            Refrescar
          </Button>
        }
      />

      <KpiGrid>
        <KpiCard
          id="open"
          title="Abiertas"
          value={measuredFrom(countsView, (counts) => counts.open)}
          tone={(n) => (n > 0 ? 'warning' : 'ok')}
          detail={oldestOpen ? `La más antigua, ${formatRelative(oldestOpen).text}` : undefined}
          href="/smartvision?status=OPEN"
        />
        <KpiCard
          id="high-open"
          title="Abiertas de severidad alta"
          value={measuredFrom(countsView, (counts) => counts.highOpen)}
          tone={(n) => (n > 0 ? 'critical' : 'ok')}
          detail="Crítica o alta"
          href={`/smartvision?severity=${HIGH_SEVERITIES.join(',')}`}
        />
        <KpiCard
          id="acknowledged"
          title="Reconocidas sin resolver"
          value={measuredFrom(countsView, (counts) => counts.acknowledged)}
          tone={(n) => (n > 0 ? 'info' : 'ok')}
          href="/smartvision?status=ACKNOWLEDGED"
        />
        <KpiCard
          id="resolved"
          title="Resueltas"
          value={measuredFrom(countsView, (counts) => counts.resolved)}
          href="/smartvision?status=RESOLVED"
        />
        <KpiCard
          id="total"
          title="Total de alertas"
          value={measuredFrom(countsView, (counts) => counts.total)}
          detail={latest ? `Última, ${formatRelative(latest).text}` : undefined}
          href="/smartvision?status=all"
        />
      </KpiGrid>

      {/* Una sola columna con `minmax(0,1fr)`: la tabla nunca ensancha la página (U08). La
          distribución va debajo; al lado dejaría la tabla sin sus columnas secundarias incluso a 1920 px. */}
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">
        <section aria-labelledby="inbox-title" className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <h2 id="inbox-title" className="text-base font-semibold text-text">
              Bandeja
            </h2>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <div className="flex items-center gap-2">
                <label htmlFor="inbox-status" className="text-sm font-medium text-text-muted">
                  Estado
                </label>
                <Select
                  id="inbox-status"
                  value={filters.status}
                  onChange={(event) => setFilters({ status: event.target.value as StatusFilter })}
                  className="w-40"
                >
                  {STATUS_FILTERS.map((status) => (
                    <option key={status} value={status}>
                      {STATUS_LABELS[status]}
                    </option>
                  ))}
                </Select>
              </div>
              <SeverityFilter value={severity} onChange={(next) => setFilters({ severity: next })} />
            </div>
          </div>

          <DataTable
            caption={`Alertas IA: ${STATUS_LABELS[filters.status].toLowerCase()}`}
            what="las alertas"
            view={rowsView}
            columns={columns}
            getRowId={(alert) => alert.alertId}
            sort={{ value: filters.sort, onChange: (next) => setFilters({ sort: next }) }}
            pagination={{
              pageIndex: filters.page - 1,
              pageSize: filters.size,
              pageSizeOptions: PAGE_SIZES,
              mode: 'client',
              onChange: ({ pageIndex, pageSize }) => setFilters({ page: pageIndex + 1, size: pageSize }),
            }}
            onRowOpen={(alert) => detail.open(alert.alertId)}
            rowLabel={(alert) =>
              `Abrir alerta: ${typeLabel(alert)}, severidad ${statusSpec('alert.severity', alert.severity).label.toLowerCase()}`
            }
            selectedRowId={detail.id}
            empty={<EmptyState {...emptyProps} />}
            onRetry={() => void listQuery.refetch()}
            sectionLabels={SECTION_LABELS}
            density="compact"
          />
        </section>

        <section aria-labelledby="categories-title" className="flex min-w-0 flex-col gap-4">
          <div>
            <h2 id="categories-title" className="text-base font-semibold text-text">
              Distribución por tipo
            </h2>
            <p className="text-xs text-text-muted">Todas las alertas, de cualquier estado</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4">
            <DataBoundary
              view={categoriesView}
              what="la distribución por tipo"
              skeleton={<CategoriesSkeleton />}
              empty={<EmptyState variant="no-data" compact title="Sin alertas aún" />}
              onRetry={() => void allQuery.refetch()}
              sectionLabels={SECTION_LABELS}
            >
              {(categories) => <CategoryProgress categories={categories} />}
            </DataBoundary>
          </div>
        </section>
      </div>

      {detail.id ? <AlertDetailDrawer alertId={detail.id} fallbackAlert={selected} onClose={detail.close} /> : null}
    </section>
  );
}
