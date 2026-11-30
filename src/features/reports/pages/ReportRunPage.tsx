import { ArrowLeft, Loader2 } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiErrorState, Card, DataBoundary, Skeleton } from '@/components/ui';
import { FOCUS_RING } from '@/components/ui/tone';
import { useToast } from '@/components/ui/toast-context';
import { queryView, type QueryView } from '@/lib/queryView';
import { cn } from '@/utils';
import { MonthlyServiceView, NarrativePanel, ReportHeader, ReportPdfPanel, SystemAiView, WeeklyOperationsView } from '../components';
import { isStatus, shouldPoll, useReportRun, useReportRuns } from '../hooks';
import { runFailureMessage } from '../model/failure';
import { shouldPollNarrative } from '../model/narrative';
import { versionInfo } from '../model/versions';
import type { ReportRun, ReportRunDetail } from '../types';

function TemplateBody({ detail }: { detail: ReportRunDetail }) {
  switch (detail.run.template) {
    case 'WEEKLY_OPERATIONS':
      return <WeeklyOperationsView values={detail.values} />;
    case 'MONTHLY_SERVICE':
      return <MonthlyServiceView values={detail.values} />;
    case 'MONTHLY_SYSTEM_AI':
      return <SystemAiView values={detail.values} />;
  }
}

function RunBody({ detail, siblings }: { detail: ReportRunDetail; siblings: ReportRun[] | undefined }) {
  const { run } = detail;
  const version = versionInfo(run, siblings ?? [run]);
  return (
    <>
      <ReportHeader run={run} version={version} />
      {run.status === 'PENDING' ? (
        <Card className="flex items-center gap-3 p-6 text-sm text-text-muted">
          {shouldPoll(detail) ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin text-brand" aria-hidden="true" />
              Generando el reporte. La página se actualiza sola.
            </>
          ) : (
            'El reporte sigue generándose y aparecerá en el listado cuando termine.'
          )}
        </Card>
      ) : run.status === 'FAILED' ? (
        <ApiErrorState title="No se pudo generar el reporte" message={runFailureMessage(run.failureReason)} />
      ) : (
        <>
          <NarrativePanel narrative={detail.narrative} pending={shouldPollNarrative(detail)} />
          <ReportPdfPanel runId={run.id} />
          <TemplateBody detail={detail} />
        </>
      )}
    </>
  );
}

/**
 * La consulta se repite cada 3 s mientras el reporte o su resumen se generan: la página ya lo
 * indica con su propio aviso, así que ese sondeo no pinta la barra de "actualizando".
 */
function withoutPollingBar(view: QueryView<ReportRunDetail>): QueryView<ReportRunDetail> {
  return view.status === 'ok' || view.status === 'empty' ? { ...view, refreshing: false } : view;
}

export function ReportRunPage() {
  const { runId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const query = useReportRun(runId);
  const siblings = useReportRuns(query.data?.run.template);
  const notFound = isStatus(query.error, 404);

  useEffect(() => {
    if (notFound) {
      toast({ type: 'warning', title: 'El reporte no existe' });
      navigate('/reports', { replace: true });
    }
  }, [notFound, navigate, toast]);

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <Link to="/reports" className={cn('inline-flex w-fit items-center gap-1 rounded text-sm text-text-muted hover:text-text', FOCUS_RING)}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Reportes
      </Link>
      {isStatus(query.error, 403) ? (
        <ApiErrorState title="Sin acceso" message="Esta sección es solo para gestión." />
      ) : (
        <DataBoundary
          view={withoutPollingBar(queryView(query, { isEmpty: () => false }))}
          what="el reporte"
          skeleton={<Skeleton className="h-96" />}
          empty={null}
          onRetry={() => void query.refetch()}
          className="gap-6"
        >
          {(detail) => <RunBody detail={detail} siblings={siblings.data} />}
        </DataBoundary>
      )}
    </section>
  );
}
