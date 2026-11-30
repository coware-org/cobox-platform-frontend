import { Link } from 'react-router-dom';
import { Card, StatusBadge } from '@/components/ui';
import { runFailureMessage } from '../model/failure';
import { formatDateTime } from '../model/format';
import { formatPeriod } from '../model/periods';
import { versionInfo } from '../model/versions';
import type { ReportRun } from '../types';

export function ReportRunsTable({ runs }: { runs: ReportRun[] }) {
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-3 font-medium">Reporte</th>
            <th className="px-4 py-3 font-medium">Periodo</th>
            <th className="px-4 py-3 font-medium">Origen</th>
            <th className="px-4 py-3 font-medium">Estado</th>
            <th className="px-4 py-3 font-medium">Generado</th>
            <th className="px-4 py-3 font-medium">Version</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {runs.map((run) => {
            const version = versionInfo(run, runs);
            return (
              <tr key={run.id} className={version.newerRunId ? 'text-slate-400' : undefined}>
                <td className="px-4 py-3">
                  <Link className="font-medium text-[#0F766E] hover:underline" to={`/reports/${run.id}`}>{run.title}</Link>
                </td>
                <td className="px-4 py-3">{formatPeriod(run.periodStart, run.periodEnd)}</td>
                <td className="px-4 py-3">{run.trigger === 'SCHEDULED' ? 'Programado' : 'A demanda'}</td>
                <td className="px-4 py-3">
                  <StatusBadge domain="report.run" value={run.status} />
                  {run.status === 'FAILED' && run.failureReason ? (
                    <p className="mt-1 max-w-xs text-xs text-[#DC2626]">{runFailureMessage(run.failureReason)}</p>
                  ) : null}
                </td>
                <td className="px-4 py-3">{formatDateTime(run.completedAt ?? run.requestedAt)}</td>
                <td className="px-4 py-3 text-xs">
                  {run.status !== 'COMPLETED' ? '-' : version.isCurrent ? 'Vigente' : 'Reemplazada'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
