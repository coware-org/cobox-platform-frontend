import { FilePlus2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmptyState, PageHeader } from '@/components/common';
import { ApiErrorState } from '@/components/shared';
import { Button, Select, Skeleton } from '@/components/ui';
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
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <PageHeader
          title="Reportes"
          description="Reportes congelados por periodo: cada uno muestra siempre los mismos numeros."
        />
        <div className="flex flex-col gap-2 sm:flex-row">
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
        </div>
      </div>

      {forbidden ? (
        <ApiErrorState title="Sin acceso" message="Esta seccion es solo para gestion." />
      ) : runs.isError ? (
        <ApiErrorState title="No se pudieron cargar los reportes" onRetry={() => void runs.refetch()} />
      ) : runs.isLoading ? (
        <Skeleton className="h-64" />
      ) : (runs.data ?? []).length === 0 ? (
        <EmptyState
          title="Todavia no hay reportes"
          description="El semanal aparece cada lunes y los mensuales el dia 1. Tambien puedes generar uno de cualquier periodo cerrado."
        />
      ) : (
        <ReportRunsTable runs={runs.data ?? []} />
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
    </div>
  );
}
