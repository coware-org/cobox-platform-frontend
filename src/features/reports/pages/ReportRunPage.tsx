import { ArrowLeft, Loader2 } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiErrorState } from '@/components/shared';
import { Card, Skeleton } from '@/components/ui';
import { useToast } from '@/components/ui/toast-context';
import { MonthlyServiceView, NarrativePanel, ReportHeader, ReportPdfPanel, SystemAiView, WeeklyOperationsView } from '../components';
import { isStatus, shouldPoll, useReportRun, useReportRuns } from '../hooks';
import { runFailureMessage } from '../model/failure';
import { shouldPollNarrative } from '../model/narrative';
import { versionInfo } from '../model/versions';
import type { ReportRunDetail } from '../types';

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

export function ReportRunPage() {
  const { runId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const query = useReportRun(runId);
  const detail = query.data;
  const siblings = useReportRuns(detail?.run.template);
  const notFound = isStatus(query.error, 404);

  useEffect(() => {
    if (notFound) {
      toast({ type: 'warning', title: 'El reporte no existe' });
      navigate('/reports', { replace: true });
    }
  }, [notFound, navigate, toast]);

  const back = (
    <Link to="/reports" className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-950">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Reportes
    </Link>
  );

  if (query.isLoading) return <div className="space-y-4">{back}<Skeleton className="h-96" /></div>;
  if (isStatus(query.error, 403)) {
    return <div className="space-y-4">{back}<ApiErrorState title="Sin acceso" message="Esta seccion es solo para gestion." /></div>;
  }
  if (query.isError || !detail) {
    return <div className="space-y-4">{back}<ApiErrorState title="No se pudo cargar el reporte" onRetry={() => void query.refetch()} /></div>;
  }

  const { run } = detail;
  const version = versionInfo(run, siblings.data ?? [run]);

  return (
    <div className="space-y-6">
      {back}
      <ReportHeader run={run} version={version} />
      {run.status === 'PENDING' ? (
        <Card className="flex items-center gap-3 p-6 text-sm text-slate-600">
          {shouldPoll(detail) ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin text-[#0F766E]" aria-hidden="true" />
              Generando el reporte. La pagina se actualiza sola.
            </>
          ) : (
            'El reporte sigue generandose y aparecera en el listado cuando termine.'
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
    </div>
  );
}
