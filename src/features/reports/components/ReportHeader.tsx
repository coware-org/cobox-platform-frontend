import { AlertTriangle, History } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui';
import { formatDateTime } from '../model/format';
import { formatPeriod } from '../model/periods';
import type { VersionInfo } from '../model/versions';
import type { ReportRun } from '../types';
import { usePrintMode } from './printMode';
import { RunStatusBadge } from './RunStatusBadge';

export function ReportHeader({ run, version }: { run: ReportRun; version: VersionInfo }) {
  const print = usePrintMode();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">{run.title}</h1>
        <RunStatusBadge status={run.status} />
      </div>
      <p className="text-sm text-slate-600">
        {formatPeriod(run.periodStart, run.periodEnd)} · {run.trigger === 'SCHEDULED' ? 'Programado' : 'A demanda'} ·
        Generado {formatDateTime(run.completedAt ?? run.requestedAt)} · Datos al {formatDateTime(run.dataBuiltAt)}
      </p>
      {run.dataStaleWarning ? (
        <Card className="flex gap-2 border-amber-200 bg-amber-50 p-3 text-sm text-[#92400E]">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          Los datos tenian mas de 26 horas cuando se genero este reporte.
        </Card>
      ) : null}
      {version.newerRunId && !print ? (
        <Card className="flex flex-wrap items-center gap-2 border-blue-200 bg-blue-50 p-3 text-sm text-[#1E3A8A]">
          <History className="h-4 w-4 shrink-0" aria-hidden="true" />
          Esta version fue reemplazada.
          <Link className="font-semibold underline" to={`/reports/${version.newerRunId}`}>Ver la vigente</Link>
        </Card>
      ) : null}
      {run.supersedesRunId && !print ? (
        <p className="text-xs text-slate-500">
          Reemplaza a la version anterior del mismo periodo.{' '}
          <Link className="underline" to={`/reports/${run.supersedesRunId}`}>Ver la anterior</Link>
        </p>
      ) : null}
    </div>
  );
}
