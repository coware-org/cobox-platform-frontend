import { KpiCard, KpiGrid as Grid } from '@/components/ui';
import { TONE_CLASSES } from '@/components/ui/tone';
import { notMeasured, value } from '@/lib/measured';
import { cn } from '@/utils';
import { formatDelta, formatValue } from '../model/format';
import { deltaTone, type Kpi } from '../model/templates';

const DELTA_TONES = {
  good: TONE_CLASSES.ok.fg,
  bad: TONE_CLASSES.critical.fg,
  neutral: 'text-text-muted',
};

/** Un valor nulo del reporte congelado no se conoce: no es cero (report-snapshots-web R5). */
const NOT_IN_REPORT = 'El reporte no tiene este dato.';

function KpiDetail({ kpi, previousLabel }: { kpi: Kpi; previousLabel: string | null }) {
  if (!kpi.hint && !previousLabel) return null;
  return (
    <>
      {previousLabel ? (
        <p className={cn('font-medium', DELTA_TONES[deltaTone(kpi.delta, kpi.direction)])}>
          {kpi.delta ? `${formatDelta(kpi.delta, kpi.unit)} vs ${previousLabel}` : `Sin dato de ${previousLabel}`}
        </p>
      ) : null}
      {/* Visible y no en un `title`: en el PDF no hay ratón. */}
      {kpi.hint ? <p className="mt-1">{kpi.hint}</p> : null}
    </>
  );
}

/** Los KPI de una plantilla sobre el `KpiCard` único (ux-foundations R6.4), con la variación por unidad. */
export function KpiGrid({ kpis, previousLabel }: { kpis: Kpi[]; previousLabel: string | null }) {
  return (
    <Grid minItemWidth="12rem">
      {kpis.map((kpi) => (
        <div key={kpi.key} className="report-print-block flex min-w-0 flex-col [&>*]:flex-1">
          <KpiCard
            id={kpi.key}
            title={kpi.label}
            value={kpi.value == null ? notMeasured(NOT_IN_REPORT) : value(kpi.value)}
            format={(n) => formatValue(n, kpi.unit)}
            detail={<KpiDetail kpi={kpi} previousLabel={previousLabel} />}
          />
        </div>
      ))}
    </Grid>
  );
}
