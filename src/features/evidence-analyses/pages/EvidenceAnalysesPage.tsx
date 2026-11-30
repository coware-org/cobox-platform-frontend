import { createColumnHelper } from '@tanstack/react-table';
import { RefreshCw } from 'lucide-react';
import {
  Button,
  DataTable,
  Drawer,
  EmptyState,
  EntityName,
  EntitySelect,
  PageHeader,
  Select,
  StatusBadge,
  type EmptyStateProps,
} from '@/components/ui';
import { statusSpec } from '@/lib/domain/statuses';
import { formatRelative } from '@/lib/format';
import { mapView, queryView, type QueryView } from '@/lib/queryView';
import { enumValue, int, sort, useUrlDetail, useUrlState } from '@/lib/urlState';
import { cn } from '@/utils';
import { evidenceTypeLabel } from '@/utils/smartvisionLabels';
import { alertContextLabels } from '@/features/alerts/services/alertDetailState';
import { AnalysisInsightsPanel, EvidenceAlerts, EvidenceAnalysisDetail, EvidenceContext, EvidenceLinksSummary } from '../components';
import { useEvidenceAnalyses, useEvidenceAnalysisDetail } from '../hooks';
import {
  ALERTS_SECTION,
  alertsSummary,
  compareAnalysisStatus,
  compareCreatedAt,
  evidenceTitle,
  personLabel,
  seenLabels,
  toApiFilters,
  type StatusFilter,
} from '../model/history';
import { mergeEvidenceDetail, toEvidenceAnalysisView } from '../services';
import { evidenceAnalysisStatuses, type EvidenceAnalysesSummary, type EvidenceAnalysis } from '../types';

const STATUS_FILTERS = ['all', ...evidenceAnalysisStatuses] as const satisfies readonly StatusFilter[];
const PAGE_SIZES = [10, 20, 50] as const;

/**
 * La vista en la URL (R10): estado, conductor, ruta, orden, orden de la tabla y página. Por defecto,
 * todas, la más reciente primero: es el historial de todo lo que analizó la IA.
 */
const HISTORY_URL = {
  status: enumValue(STATUS_FILTERS, { default: 'all' }),
  driverId: int({ default: 0, min: 1 }),
  routeId: int({ default: 0, min: 1 }),
  orderId: int({ default: 0, min: 1 }),
  sort: sort(['status', 'createdAt'], { default: 'createdAt:desc' }),
  page: int({ default: 1, min: 1 }),
  size: int({ default: 20, min: 5, max: 100 }),
};

/** Secciones que el BFF puede no componer; sus datos salen "—" con el motivo. */
const SECTION_LABELS: Record<string, string> = {
  driver: 'Conductores',
  route: 'Rutas',
  vehicle: 'Vehículos',
  order: 'Órdenes',
  'smartvision.alerts': 'Alertas de cada evidencia',
};

const summaryOptions = {
  isEmpty: (data: EvidenceAnalysesSummary) => data.analyses.length === 0,
  degraded: (data: EvidenceAnalysesSummary) => data.degradedSections,
};

const columnHelper = createColumnHelper<EvidenceAnalysis>();

/** "Foto de entrega · Caja, Paquete": el tipo y lo que vio la IA, para reconocer la foto. */
function evidenceLabel(analysis: EvidenceAnalysis): string {
  const type = analysis.evidenceType ? evidenceTypeLabel(analysis.evidenceType) : 'Evidencia';
  const seen = seenLabels(analysis.detectedLabels);
  return seen ? `${type} · ${seen}` : type;
}

function Truncated({ text, className }: { text: string; className?: string }) {
  return (
    <span className={cn('block truncate', className)} title={text}>
      {text}
    </span>
  );
}

/**
 * Columnas de la lista. Las de texto se recortan a su ancho mínimo (con el texto completo en
 * `title`), así la tabla cabe a 1024, 1280 y 1440 px sin scroll (`tests/ux-evidence-closing`).
 */
const columns = [
  columnHelper.accessor('status', {
    header: 'Estado',
    cell: (info) => <StatusBadge domain="analysis.status" value={info.getValue()} size="sm" />,
    sortingFn: (left, right) => compareAnalysisStatus(left.original.status, right.original.status),
    sortDescFirst: true,
    meta: { priority: 1, minWidth: '11rem' },
  }),
  columnHelper.accessor((analysis) => evidenceLabel(analysis), {
    id: 'evidence',
    header: 'Evidencia',
    cell: (info) => <Truncated text={info.getValue()} className="font-medium" />,
    enableSorting: false,
    meta: { priority: 1, minWidth: '9rem', grow: true },
  }),
  columnHelper.accessor('createdAt', {
    header: 'Recibida',
    cell: (info) => {
      const relative = formatRelative(info.getValue());
      return (
        <time dateTime={info.getValue() ?? undefined} title={relative.title} className="whitespace-nowrap text-text-muted">
          {relative.text}
        </time>
      );
    },
    sortingFn: (left, right) => compareCreatedAt(left.original.createdAt, right.original.createdAt),
    meta: { priority: 1, minWidth: '6rem' },
  }),
  columnHelper.accessor(
    (analysis) => alertsSummary(analysis.alerts, analysis.degradedSections?.some((section) => section.section === ALERTS_SECTION)),
    {
      id: 'alerts',
      header: 'Alertas',
      cell: (info) => <Truncated text={info.getValue()} className="max-w-[7rem]" />,
      enableSorting: false,
      meta: { priority: 2, minWidth: '7rem' },
    },
  ),
  columnHelper.display({
    id: 'driver',
    header: 'Conductor',
    cell: (info) => {
      const row = info.row.original;
      return (
        <span className="block max-w-[9rem] truncate">
          {row.driverId ? (
            <EntityName kind="driver" id={row.driverId} label={personLabel(row.driverName)} />
          ) : (
            alertContextLabels(row).driver
          )}
        </span>
      );
    },
    meta: { priority: 2, minWidth: '9rem', label: 'Conductor' },
  }),
  columnHelper.accessor((analysis) => alertContextLabels(analysis).vehicle, {
    id: 'vehicle',
    header: 'Vehículo',
    cell: (info) => <Truncated text={info.getValue()} className="max-w-[5.5rem]" />,
    enableSorting: false,
    meta: { priority: 2, minWidth: '5.5rem' },
  }),
  columnHelper.accessor((analysis) => alertContextLabels(analysis).route, {
    id: 'route',
    header: 'Ruta',
    cell: (info) => <Truncated text={info.getValue()} className="max-w-[9rem]" />,
    enableSorting: false,
    meta: { priority: 3, minWidth: '9rem' },
  }),
  columnHelper.accessor((analysis) => alertContextLabels(analysis).order, {
    id: 'order',
    header: 'Orden',
    cell: (info) => <Truncated text={info.getValue()} className="max-w-[10rem]" />,
    enableSorting: false,
    meta: { priority: 3, minWidth: '10rem' },
  }),
];

/** Un filtro por nombre (conductor, ruta u orden), nunca por un ID tecleado (U13, R11.4). */
/** Pistas cortas: el campo es estrecho y la etiqueta ya dice qué se busca. */
const FILTER_PLACEHOLDER = { driver: 'Nombre o correo', route: 'Título', order: 'Dirección' } as const;

function EntityFilter({ id, label, kind, value, onChange }: {
  id: string;
  label: string;
  kind: 'driver' | 'route' | 'order';
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-text-muted">
        {label}
      </label>
      <EntitySelect
        id={id}
        kind={kind}
        value={value > 0 ? String(value) : null}
        onChange={(next) => onChange(next ? Number(next) || 0 : 0)}
        placeholder={FILTER_PLACEHOLDER[kind]}
      />
    </div>
  );
}

/**
 * Evidencias (ux-foundations PR 7): todos los análisis de IA de las fotos de los conductores,
 * incluidos los que no levantan alerta. Los filtros, el orden, la página y la evidencia abierta
 * viven en la URL. Sin red o con el BFF caído, "No disponible", nunca "No hay…" (U02).
 */
export function EvidenceAnalysesPage() {
  const [filters, setFilters] = useUrlState(HISTORY_URL);
  const detail = useUrlDetail('evidenceId');
  const apiFilters = toApiFilters(filters);

  const query = useEvidenceAnalyses(apiFilters);
  const listView = queryView(query, summaryOptions);
  const rowsView: QueryView<EvidenceAnalysis[]> = mapView(listView, (data) => data.analyses);
  const analyses = query.data?.analyses ?? [];

  // El detalle se lee de ai-validation y se fusiona con la fila, que trae el contexto del BFF.
  const contextRecord = detail.id ? (analyses.find((analysis) => analysis.clientEvidenceId === detail.id) ?? null) : null;
  const detailQuery = useEvidenceAnalysisDetail(detail.id);
  const detailView = mergeEvidenceDetail(contextRecord ? toEvidenceAnalysisView(contextRecord) : null, detailQuery.data);

  const filtered = filters.status !== 'all' || filters.driverId > 0 || filters.routeId > 0 || filters.orderId > 0;
  const clearFilters = () => setFilters({ status: 'all', driverId: 0, routeId: 0, orderId: 0 });
  const emptyProps: EmptyStateProps = filtered
    ? { variant: 'filtered', action: { onClick: clearFilters } }
    : { variant: 'no-data', title: 'Sin evidencias aún', description: 'Aparecerán aquí cuando la IA analice las fotos de los conductores.' };

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Evidencias"
        description="Todos los análisis de IA de las fotos de los conductores, también los que no levantan alerta"
        actions={
          <Button variant="secondary" onClick={() => void query.refetch()} disabled={query.isFetching}>
            <RefreshCw className={cn('h-4 w-4', query.isFetching && 'animate-spin')} aria-hidden="true" />
            Refrescar
          </Button>
        }
      />

      <section aria-labelledby="evidence-filters-title" className="flex min-w-0 flex-col gap-3">
        <h2 id="evidence-filters-title" className="sr-only">
          Filtros
        </h2>
        {/* Cuatro filtros en una fila desde 1280 px; en dos por debajo. `minmax(0,1fr)`: nunca empujan la página. */}
        <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] items-end gap-x-4 gap-y-3 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="evidence-status" className="text-sm font-medium text-text-muted">
              Estado
            </label>
            <Select
              id="evidence-status"
              value={filters.status}
              onChange={(event) => setFilters({ status: event.target.value as StatusFilter })}
            >
              {STATUS_FILTERS.map((status) => (
                <option key={status} value={status}>
                  {status === 'all' ? 'Todos' : statusSpec('analysis.status', status).label}
                </option>
              ))}
            </Select>
          </div>
          <EntityFilter id="evidence-driver" label="Conductor" kind="driver" value={filters.driverId} onChange={(driverId) => setFilters({ driverId })} />
          <EntityFilter id="evidence-route" label="Ruta" kind="route" value={filters.routeId} onChange={(routeId) => setFilters({ routeId })} />
          <EntityFilter id="evidence-order" label="Orden" kind="order" value={filters.orderId} onChange={(orderId) => setFilters({ orderId })} />
          <Button variant="ghost" onClick={clearFilters} disabled={!filtered} className="justify-self-start">
            Limpiar filtros
          </Button>
        </div>
      </section>

      {analyses.length > 0 ? (
        <AnalysisInsightsPanel analyses={analyses} filters={apiFilters} disabled={query.isFetching} />
      ) : null}

      <DataTable
        caption="Evidencias analizadas por la IA"
        what="las evidencias"
        view={rowsView}
        columns={columns}
        getRowId={(analysis) => analysis.clientEvidenceId}
        sort={{ value: filters.sort, onChange: (next) => setFilters({ sort: next }) }}
        pagination={{
          pageIndex: filters.page - 1,
          pageSize: filters.size,
          pageSizeOptions: PAGE_SIZES,
          mode: 'client',
          onChange: ({ pageIndex, pageSize }) => setFilters({ page: pageIndex + 1, size: pageSize }),
        }}
        onRowOpen={(analysis) => detail.open(analysis.clientEvidenceId)}
        rowLabel={(analysis) =>
          `Abrir evidencia: ${evidenceTitle(analysis)}, ${statusSpec('analysis.status', analysis.status).label.toLowerCase()}`
        }
        selectedRowId={detail.id}
        empty={<EmptyState {...emptyProps} />}
        onRetry={() => void query.refetch()}
        sectionLabels={SECTION_LABELS}
        density="compact"
      />

      {detail.id ? (
        <Drawer
          open
          title={evidenceTitle(detailView)}
          subtitle={<EvidenceLinksSummary row={contextRecord} />}
          onClose={detail.close}
          width="lg"
        >
          <EvidenceAnalysisDetail
            evidenceId={detail.id}
            analysis={detailView}
            isLoading={detailQuery.isLoading && !detailView}
            error={detailQuery.error}
            onRetry={() => void detailQuery.refetch()}
            emptyMessage="Esta evidencia aún no tiene un análisis registrado."
          />
          <EvidenceAlerts row={contextRecord} loading={listView.status === 'loading'} />
          {detailView ? <EvidenceContext analysis={detailView} /> : null}
        </Drawer>
      ) : null}
    </section>
  );
}
