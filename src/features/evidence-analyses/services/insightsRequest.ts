import type { InsightsRequest } from '../../reports/types';
import type { EvidenceAnalysis, EvidenceAnalysisFilters } from '../types';

const insightsLimit = 300;

export function buildInsightsRequest(
  analyses: EvidenceAnalysis[],
  appliedFilters: EvidenceAnalysisFilters,
): InsightsRequest {
  const rows = [...analyses]
    .sort((a, b) => {
      const aTime = a.createdAt ? Date.parse(a.createdAt) : Number.NEGATIVE_INFINITY;
      const bTime = b.createdAt ? Date.parse(b.createdAt) : Number.NEGATIVE_INFINITY;
      return (Number.isFinite(bTime) ? bTime : Number.NEGATIVE_INFINITY)
        - (Number.isFinite(aTime) ? aTime : Number.NEGATIVE_INFINITY);
    })
    .slice(0, insightsLimit);

  return {
    analyses: rows.map((row) => ({
      status: row.status,
      evidenceType: row.evidenceType,
      driverId: row.driverId,
      driverName: row.driverName,
      routeId: row.routeId,
      routeTitle: row.routeTitle,
      vehiclePlate: row.vehiclePlate,
      confidence: row.confidence,
      fraudScore: row.fraudScore,
      verdict: row.dimensional?.verdict ?? null,
      recommendation: row.dimensional?.recommendation ?? null,
      reasonCodes: [
        ...(row.dimensional?.reasonCodes.known ?? []),
        ...(row.dimensional?.reasonCodes.unknown ?? []),
      ],
      labels: row.detectedLabels ?? [],
      createdAt: row.createdAt && Number.isFinite(Date.parse(row.createdAt))
        ? row.createdAt
        : null,
    })),
    filters: Object.fromEntries(
      Object.entries(appliedFilters)
        .filter(([, value]) => value !== undefined)
        .map(([key, value]) => [key, String(value)]),
    ),
  };
}
