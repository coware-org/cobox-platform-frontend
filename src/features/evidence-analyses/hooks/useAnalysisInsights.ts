import { useMutation } from '@tanstack/react-query';
import { insightsService } from '../services/insightsService';
import type { EvidenceAnalysis, EvidenceAnalysisFilters } from '../types';

type Variables = { analyses: EvidenceAnalysis[]; filters: EvidenceAnalysisFilters };

/**
 * Mutacion y no consulta: generar conclusiones cuesta una llamada al modelo, asi que solo ocurre
 * cuando el gestor la pide, nunca al refrescar el historial.
 */
export function useAnalysisInsights() {
  return useMutation({
    mutationFn: ({ analyses, filters }: Variables) => insightsService.generate(analyses, filters),
  });
}
