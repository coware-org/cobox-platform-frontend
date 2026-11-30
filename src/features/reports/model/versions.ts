import type { ReportRun } from '../types/index.ts';

function periodKey(run: Pick<ReportRun, 'template' | 'periodStart'>): string {
  return `${run.template}|${run.periodStart}`;
}

/** Id del run vigente (COMPLETED de mayor id) por plantilla y periodo. */
export function latestCompletedByPeriod(runs: ReportRun[]): Map<string, string> {
  const latest = new Map<string, string>();
  for (const run of runs) {
    if (run.status !== 'COMPLETED') continue;
    const key = periodKey(run);
    const current = latest.get(key);
    if (current === undefined || Number(run.id) > Number(current)) latest.set(key, run.id);
  }
  return latest;
}

export type VersionInfo = {
  /** Es la version vigente de su periodo. */
  isCurrent: boolean;
  /** Si hay una version mas nueva del mismo periodo, su id. */
  newerRunId: string | null;
};

export function versionInfo(run: ReportRun, runs: ReportRun[]): VersionInfo {
  const latest = latestCompletedByPeriod(runs).get(periodKey(run)) ?? null;
  if (run.status !== 'COMPLETED') return { isCurrent: false, newerRunId: latest };
  const isCurrent = latest === null || latest === run.id || Number(latest) < Number(run.id);
  return { isCurrent, newerRunId: isCurrent ? null : latest };
}
