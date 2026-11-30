export type ReportTemplateCode = 'WEEKLY_OPERATIONS' | 'MONTHLY_SERVICE' | 'MONTHLY_SYSTEM_AI';
export type ReportPeriodType = 'WEEK' | 'MONTH';
export type ReportRunStatus = 'PENDING' | 'COMPLETED' | 'FAILED';
export type ReportRunTrigger = 'SCHEDULED' | 'ON_DEMAND';
export type ReportUnit = 'count' | 'pct' | 'hours' | 'seconds';

/** Fecha sin zona, `YYYY-MM-DD`. */
export type IsoDate = string;

export type ReportTemplate = {
  code: ReportTemplateCode;
  title: string;
  periodType: ReportPeriodType;
  previousPeriods: number;
};

/** periodEnd es exclusivo: la semana del lunes 23 termina el lunes 30. */
export type ReportRun = {
  id: string;
  template: ReportTemplateCode;
  title: string;
  periodStart: IsoDate;
  periodEnd: IsoDate;
  trigger: ReportRunTrigger;
  status: ReportRunStatus;
  requestedAt: string;
  completedAt: string | null;
  dataBuiltAt: string | null;
  dataStaleWarning: boolean;
  valueCount: number | null;
  supersedesRunId: string | null;
  failureReason: string | null;
};

/** value nulo = no se conoce (no es cero). periodOffset 0 = periodo del reporte; -1, -2 = anteriores. */
export type ReportValue = {
  periodOffset: number;
  periodStart: IsoDate;
  periodEnd: IsoDate;
  metric: string;
  dims: Record<string, string | number>;
  value: number | null;
  unit: ReportUnit;
};

export type ReportAnomaly = {
  metric: string;
  label: string;
  unit: ReportUnit;
  value: number;
  baseline: number;
  direction: 'UP' | 'DOWN';
  score: number;
  historyPeriods: number;
};

/** source LLM: redactada por el modelo con cifras verificadas; RULES: respaldo por reglas. */
export type ReportNarrative = {
  source: 'LLM' | 'RULES';
  summary: string;
  highlights: string[];
  anomalies: ReportAnomaly[];
  modelId: string | null;
  fallbackReason: string | null;
  numbersChecked: number | null;
  generatedAt: string | null;
};

export type ReportRunDetail = {
  run: ReportRun;
  values: ReportValue[];
  narrative?: ReportNarrative | null;
};

export type ReportPeriod = { start: IsoDate; end: IsoDate };
