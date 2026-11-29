export type Report = {
  id: string;
  name: string;
  type: 'operations' | 'incidents' | 'maintenance';
};

export type ReportCategory =
  | 'incidents'
  | 'operations'
  | 'smartvision'
  | 'maintenance'
  | 'fleet'
  | 'deliveries';

export type ReportMetric = {
  id: number;
  metricName: string;
  metricValue: number | string;
  aggregatedAt: string;
  [key: string]: unknown;
};

export type IncidentReportMetric = {
  id: number;
  metricName: string;
  metricValue: string;
  aggregatedAt: string;
};

export type InsightsRequest = {
  analyses: InsightsAnalysisRow[];
  filters?: Record<string, string>;
};

export type InsightsAnalysisRow = {
  status: string | null;
  evidenceType: string | null;
  driverId: number | null;
  driverName: string | null;
  routeId: number | null;
  routeTitle: string | null;
  vehiclePlate: string | null;
  confidence: number | null;
  fraudScore: number | null;
  verdict: string | null;
  recommendation: string | null;
  reasonCodes: string[];
  labels: string[];
  createdAt: string | null;
};

export type InsightsRankedEntry = {
  key: string;
  label: string;
  count: number;
};

export type InsightsIncidentSnapshot = {
  total: number;
  openHighSeverity: number;
  byType: Record<string, number>;
  bySeverity: Record<string, number>;
  byStatus: Record<string, number>;
  goldIncidentMetrics: Record<string, string>;
  smartVisionMetrics: Record<string, string>;
};

export type InsightsMetrics = {
  analysesCount: number;
  byStatus: Record<string, number>;
  byVerdict: Record<string, number>;
  byRecommendation: Record<string, number>;
  attentionCount: number;
  attentionRate: number;
  fraudRate: number;
  recaptureRate: number;
  degradedRate: number;
  failedCount: number;
  pendingCount: number;
  averageConfidence: number | null;
  averageFraudScore: number | null;
  topDriversNeedingAttention: InsightsRankedEntry[];
  topRoutesNeedingAttention: InsightsRankedEntry[];
  topReasonCodes: InsightsRankedEntry[];
  periodStart: string | null;
  periodEnd: string | null;
  incidents: InsightsIncidentSnapshot;
};

export type InsightsFinding = {
  title: string;
  detail: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
};

export type InsightsResponse = {
  summary: string | null;
  findings: InsightsFinding[];
  recommendations: string[];
  metrics: InsightsMetrics;
  source: 'AI' | 'RULES';
  model: string | null;
  generatedAt: string | null;
  scope: { analyses: number; incidents: number };
};
