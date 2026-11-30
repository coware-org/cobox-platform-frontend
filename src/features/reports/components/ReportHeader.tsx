import { History, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/ui';
import { INLINE_ACTION, TONE_CLASSES } from '@/components/ui/tone';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/utils';
import { formatPeriod } from '../model/periods';
import type { VersionInfo } from '../model/versions';
import type { ReportRun } from '../types';
import { usePrintMode } from './printMode';

const NOTICE = 'flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm';

export function ReportHeader({ run, version }: { run: ReportRun; version: VersionInfo }) {
  const print = usePrintMode();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold text-text">{run.title}</h1>
        <StatusBadge domain="report.run" value={run.status} />
      </div>
      <p className="text-sm text-text-muted">
        {formatPeriod(run.periodStart, run.periodEnd)} · {run.trigger === 'SCHEDULED' ? 'Programado' : 'A demanda'} ·
        Generado {formatDateTime(run.completedAt ?? run.requestedAt)}
        {run.dataBuiltAt ? ` · Datos al ${formatDateTime(run.dataBuiltAt)}` : null}
      </p>
      {run.dataStaleWarning ? (
        <div className={cn(NOTICE, TONE_CLASSES.warning.border, TONE_CLASSES.warning.bg, TONE_CLASSES.warning.fg)}>
          <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          Los datos tenían más de 26 horas cuando se generó este reporte.
        </div>
      ) : null}
      {version.newerRunId && !print ? (
        <div className={cn(NOTICE, TONE_CLASSES.info.border, TONE_CLASSES.info.bg, TONE_CLASSES.info.fg)}>
          <History className="h-4 w-4 shrink-0" aria-hidden="true" />
          Esta versión fue reemplazada.
          <Link className={INLINE_ACTION} to={`/reports/${version.newerRunId}`}>Ver la vigente</Link>
        </div>
      ) : null}
      {run.supersedesRunId && !print ? (
        <p className="text-xs text-text-muted">
          Reemplaza a la versión anterior del mismo periodo.{' '}
          <Link className={INLINE_ACTION} to={`/reports/${run.supersedesRunId}`}>Ver la anterior</Link>
        </p>
      ) : null}
    </div>
  );
}
