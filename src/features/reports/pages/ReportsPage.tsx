import { FilePlus2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiErrorState, Button, DataBoundary, EmptyState, PageHeader, Select, Skeleton } from '@/components/ui';
import { queryView } from '@/lib/queryView';
import { GenerateReportDialog, ReportRunsTable } from '../components';
import { isStatus, useReportRuns, useReportTemplates } from '../hooks';
import type { ReportTemplateCode } from '../types';

export function ReportsPage() {
  const navigate = useNavigate();
  const [template, setTemplate] = useState<ReportTemplateCode | ''>('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const templates = useReportTemplates();
  const runs = useReportRuns(template || undefined);
  const forbidden = isStatus(runs.error, 403) || isStatus(templates.error, 403);

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Reportes"
        description="Reportes congelados por periodo: cada uno muestra siempre los mismos números."
        actions={(
          <>
            <Select
              aria-label="Filtrar por plantilla"
              value={template}
              onChange={(event) => setTemplate(event.target.value as ReportTemplateCode | '')}
            >
              <option value="">Todas las plantillas</option>
              {(templates.data ?? []).map((item) => <option key={item.code} value={item.code}>{item.title}</option>)}
            </Select>
            <Button onClick={() => setDialogOpen(true)} disabled={!templates.data?.length}>
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              Generar reporte
            </Button>
          </>
        )}
      />

      {forbidden ? (
        <ApiErrorState title="Sin acceso" message="Esta sección es solo para gestión." />
      ) : (
        <DataBoundary
          view={queryView(runs)}
          what="los reportes"
          skeleton={<Skeleton className="h-64" />}
          empty={template ? (
            <EmptyState variant="filtered" title="Ningún reporte de esta plantilla" action={{ onClick: () => setTemplate('') }} />
          ) : (
            <EmptyState
              variant="no-data"
              title="Todavía no hay reportes"
              description="El semanal aparece cada lunes y los mensuales el día 1. También puedes generar uno de cualquier periodo cerrado."
            />
          )}
          onRetry={() => void runs.refetch()}
        >
          {(data) => <ReportRunsTable runs={data} />}
        </DataBoundary>
      )}

      <GenerateReportDialog
        open={dialogOpen}
        templates={templates.data ?? []}
        onClose={() => setDialogOpen(false)}
        onRequested={(run) => {
          setDialogOpen(false);
          navigate(`/reports/${run.id}`);
        }}
      />
    </section>
  );
}
