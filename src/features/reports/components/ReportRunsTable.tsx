import { Link } from 'react-router-dom';
import { Card, StatusBadge } from '@/components/ui';
import { FOCUS_RING, TONE_CLASSES } from '@/components/ui/tone';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/utils';
import { runFailureMessage } from '../model/failure';
import { formatPeriod } from '../model/periods';
import { versionInfo } from '../model/versions';
import type { ReportRun } from '../types';

const HEADERS = ['Reporte', 'Periodo', 'Origen', 'Estado', 'Generado', 'Versión'];

export function ReportRunsTable({ runs }: { runs: ReportRun[] }) {
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full min-w-[40rem] text-sm">
        <caption className="sr-only">Reportes generados</caption>
        <thead className="bg-surface-muted text-left text-xs uppercase text-text-muted">
          <tr>
            {HEADERS.map((header) => <th key={header} scope="col" className="px-4 py-3 font-medium">{header}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-border text-text">
          {runs.map((run) => {
            const version = versionInfo(run, runs);
            return (
              <tr key={run.id} className={version.newerRunId ? 'text-text-muted' : undefined}>
                <td className="px-4 py-3">
                  <Link className={cn('rounded font-medium text-brand hover:underline', FOCUS_RING)} to={`/reports/${run.id}`}>{run.title}</Link>
                </td>
                <td className="px-4 py-3">{formatPeriod(run.periodStart, run.periodEnd)}</td>
                <td className="px-4 py-3">{run.trigger === 'SCHEDULED' ? 'Programado' : 'A demanda'}</td>
                <td className="px-4 py-3">
                  <StatusBadge domain="report.run" value={run.status} />
                  {run.status === 'FAILED' && run.failureReason ? (
                    <p className={cn('mt-1 max-w-xs text-xs', TONE_CLASSES.critical.fg)}>{runFailureMessage(run.failureReason)}</p>
                  ) : null}
                </td>
                <td className="px-4 py-3">{formatDateTime(run.completedAt ?? run.requestedAt)}</td>
                <td className="px-4 py-3 text-xs">
                  {run.status !== 'COMPLETED' ? '—' : version.isCurrent ? 'Vigente' : 'Reemplazada'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
