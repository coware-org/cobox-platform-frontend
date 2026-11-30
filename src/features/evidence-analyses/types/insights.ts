export type InsightSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export type InsightFinding = {
  title: string;
  detail: string;
  severity: InsightSeverity;
};

/** Fila del historial tal como viaja a report-service (POST /api/v1/reports/insights). */
export type InsightAnalysisRow = {
  status: string | null;
  evidenceType: string | null;
  driverId: number | null;
  driverName: string | null;
  routeId: number | null;
  routeTitle: string | null;
  vehiclePlate: string | null;
  confidence: number | null;
  /** `LOW | MEDIUM | HIGH | NOT_EVALUATED`, o null si el analisis no la trae (anterior a V4). */
  fraudRisk: string | null;
  verdict: string | null;
  recommendation: string | null;
  reasonCodes: string[];
  labels: string[];
  createdAt: string | null;
};

export type InsightsRequest = {
  analyses: InsightAnalysisRow[];
  filters: Record<string, string>;
};

export type AnalysisInsights = {
  summary: string;
  findings: InsightFinding[];
  recommendations: string[];
  source: 'AI' | 'RULES';
  model: string;
  generatedAt: string | null;
  analysesCount: number;
  incidentsCount: number;
  attentionRate: number | null;
  fraudRate: number | null;
  averageConfidence: number | null;
};
