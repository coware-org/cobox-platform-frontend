import { useMemo } from 'react';
import { Card } from '@/components/ui';
import { STATUS_TONES } from '@/lib/tokens';
import { useDriverNames } from '../hooks';
import { buildMonthlyService, buildSystemAi, buildWeeklyOperations } from '../model/templates';
import type { ReportValue } from '../types';
import { BreakdownChart } from './BreakdownChart';
import { DriverTable } from './DriverTable';
import { KpiGrid } from './KpiGrid';
import { TrendChart } from './TrendChart';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold text-text">{title}</h2>
      {children}
    </section>
  );
}

type ViewProps = { values: ReportValue[]; driverNames?: Map<string, string> };

export function WeeklyOperationsView({ values, driverNames }: ViewProps) {
  const view = useMemo(() => buildWeeklyOperations(values), [values]);
  // En impresión los nombres llegan inyectados y no se consulta nada.
  const names = useDriverNames(view.drivers.length > 0 && !driverNames);
  return (
    <div className="space-y-6">
      <Section title="Semana">
        <KpiGrid kpis={view.kpis} previousLabel={view.hasPrevious ? 'semana anterior' : null} />
      </Section>
      <Section title="Incidentes de la semana">
        <div className="grid gap-4 xl:grid-cols-2">
          <BreakdownChart title="Por severidad" rows={view.incidentsBySeverity} emptyMessage="Sin incidentes reportados." color={STATUS_TONES.critical.fill} />
          <BreakdownChart title="Por tipo" rows={view.incidentsByType} emptyMessage="Sin incidentes reportados." color={STATUS_TONES.warning.fill} />
        </div>
      </Section>
      <Section title="Conductores">
        <DriverTable rows={view.drivers} names={driverNames ?? names.data ?? new Map()} />
      </Section>
    </div>
  );
}

export function MonthlyServiceView({ values }: { values: ReportValue[] }) {
  const view = useMemo(() => buildMonthlyService(values), [values]);
  const missingNote = view.missingOffsets.length > 0
    ? `Sin datos de ${view.missingOffsets.length === 1 ? 'un mes anterior' : `${view.missingOffsets.length} meses anteriores`}: son previos al inicio de los datos.`
    : null;
  return (
    <div className="space-y-6">
      <Section title="Mes">
        <KpiGrid kpis={view.kpis} previousLabel={view.hasPrevious ? 'mes anterior' : null} />
      </Section>
      <Card className="report-print-block bg-surface-muted p-4 text-sm text-text-muted">
        Un pedido llega a tiempo si se entregó antes del fin estimado de la ruta que lo llevó. Los pedidos de rutas
        sin fin estimado no entran en la tasa. Graves son los incidentes de severidad alta o crítica.
      </Card>
      <TrendChart points={view.trend} missingNote={missingNote} />
    </div>
  );
}

export function SystemAiView({ values }: { values: ReportValue[] }) {
  const view = useMemo(() => buildSystemAi(values), [values]);
  return (
    <div className="space-y-6">
      <Section title="Validación de evidencias con IA">
        <KpiGrid kpis={view.kpis} previousLabel={view.hasPrevious ? 'mes anterior' : null} />
      </Section>
      <Section title="Distribución de análisis">
        <div className="grid gap-4 xl:grid-cols-3">
          <BreakdownChart title="Por estado" rows={view.byStatus} emptyMessage="Sin análisis en el mes." />
          <BreakdownChart title="Por veredicto" rows={view.byVerdict} emptyMessage="Sin análisis en el mes." color={STATUS_TONES.info.fill} />
          <BreakdownChart title="Por origen de captura" rows={view.byCaptureSource} emptyMessage="Sin análisis en el mes." color={STATUS_TONES.neutral.fill} />
        </div>
      </Section>
    </div>
  );
}
