import { reportApiClient } from '@/features/reports/services/reportsService';
import type { EvidenceAnalysis, EvidenceAnalysisFilters } from '../types';
import type { AnalysisInsights } from '../types/insights';
import { parseInsightsResponse, toInsightsRequest } from './insightsMapper';

export const insightsService = {
  /** Conclusiones con IA sobre las filas visibles (report-service, POST /api/v1/reports/insights). */
  async generate(analyses: EvidenceAnalysis[], filters: EvidenceAnalysisFilters): Promise<AnalysisInsights> {
    const { data } = await reportApiClient.post<unknown>('/reports/insights', toInsightsRequest(analyses, filters), {
      timeout: 45_000,
    });
    return parseInsightsResponse(data);
  },
};
