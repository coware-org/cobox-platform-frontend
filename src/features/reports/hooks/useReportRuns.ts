import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { driversService } from '@/features/drivers/services';
import { buildDriverNameIndex } from '@/lib/domain/entities';
import { reportRunsService, reportUsersService } from '../services/reportsService';
import { shouldPollNarrative } from '../model/narrative';
import type { ReportDocument } from '../model/pdfPanel';
import type { ReportRunDetail, ReportTemplateCode } from '../types';

export const POLL_INTERVAL_MS = 3_000;
export const POLL_LIMIT_MS = 120_000;

export function useReportTemplates() {
  return useQuery({ queryKey: ['report-templates'], queryFn: reportRunsService.listTemplates, staleTime: Infinity });
}

export function useReportRuns(template?: ReportTemplateCode) {
  return useQuery({
    queryKey: ['report-runs', template ?? 'all'],
    queryFn: () => reportRunsService.listRuns(template),
  });
}

/** true mientras el run sigue pendiente y no han pasado 2 minutos desde que se pidio. */
export function shouldPoll(detail: ReportRunDetail | undefined, now: number = Date.now()): boolean {
  if (!detail || detail.run.status !== 'PENDING') return false;
  return now - Date.parse(detail.run.requestedAt) < POLL_LIMIT_MS;
}

export function useReportRun(id: string | undefined) {
  return useQuery({
    queryKey: ['report-run', id],
    queryFn: () => reportRunsService.getRun(id as string),
    enabled: Boolean(id),
    retry: (count, error) => !isStatus(error, 404) && !isStatus(error, 403) && count < 2,
    // Pendiente: hasta COMPLETED o FAILED. Completado sin narrativa: hasta que llegue (tope 2 min).
    refetchInterval: (query) => (shouldPoll(query.state.data) || shouldPollNarrative(query.state.data) ? POLL_INTERVAL_MS : false),
  });
}

export function useRequestReportRun() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ template, periodStart }: { template: ReportTemplateCode; periodStart: string }) =>
      reportRunsService.requestRun(template, periodStart),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['report-runs'] }),
  });
}

/** Nombres de conductor. Si falla alguna consulta, el indice queda vacio y se muestra "Conductor #id". */
export function useDriverNames(enabled: boolean) {
  return useQuery({
    queryKey: ['report-driver-names'],
    enabled,
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async () => {
      const [drivers, users] = await Promise.all([
        driversService.getDrivers().catch(() => []),
        reportUsersService.getUsers().catch(() => []),
      ]);
      return buildDriverNameIndex(drivers.map((driver) => ({ id: driver.id, email: driver.email || null })), users);
    },
  });
}

export function isStatus(error: unknown, status: number): boolean {
  return Boolean(error && typeof error === 'object' && 'response' in error
    && (error as { response?: { status?: number } }).response?.status === status);
}

export function errorMessage(error: unknown): string | null {
  if (error && typeof error === 'object' && 'response' in error) {
    const data = (error as { response?: { data?: { message?: string } } }).response?.data;
    if (data?.message) return data.message;
  }
  return null;
}

export const DOCUMENT_POLL_INTERVAL_MS = 5_000;
export const DOCUMENT_POLL_LIMIT_MS = 180_000;

export function shouldPollDocument(document: ReportDocument | undefined, now: number = Date.now()): boolean {
  if (!document || document.status !== 'PENDING') return false;
  return now - Date.parse(document.requestedAt) < DOCUMENT_POLL_LIMIT_MS;
}

/** Estado del PDF del run. 404 (nunca pedido) y 503 (no activado) son respuestas, no errores a reintentar. */
export function useReportDocument(id: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['report-document', id],
    queryFn: () => reportRunsService.getDocument(id as string),
    enabled: Boolean(id) && enabled,
    retry: (count, error) => !isStatus(error, 404) && !isStatus(error, 503) && !isStatus(error, 403) && count < 2,
    refetchInterval: (query) => (shouldPollDocument(query.state.data) ? DOCUMENT_POLL_INTERVAL_MS : false),
  });
}

export function useRequestReportDocument(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => reportRunsService.requestDocument(id),
    onSuccess: (document) => queryClient.setQueryData(['report-document', id], document),
  });
}

export function httpStatus(error: unknown): number | null {
  if (error && typeof error === 'object' && 'response' in error) {
    return (error as { response?: { status?: number } }).response?.status ?? null;
  }
  return null;
}
