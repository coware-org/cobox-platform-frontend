import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { incidentsKeys } from '@/features/incidents/hooks';
import { alertsService } from '../services/alertsService';
import type {
  AlertStatus,
  ReopenAlertPayload,
  ResolveAlertPayload,
} from '../types';

export const alertsKeys = {
  all: ['alerts'] as const,
  list: (status?: AlertStatus) => ['alerts', status ?? 'all'] as const,
  detail: (alertId: string) => ['alerts', 'detail', alertId] as const,
};

/**
 * Bandeja de alertas de SmartVision. Es la unica fuente de listado de alertas
 * del frontend: la usan tanto el inbox de SmartVision IA como sus KPIs.
 */
export function useAlerts(status?: AlertStatus) {
  return useQuery({
    queryKey: alertsKeys.list(status),
    queryFn: () => alertsService.getAlerts(status),
  });
}

/**
 * Detalle de la alerta desde el BFF: alerta, analisis, incidente vinculado y
 * contexto operativo. Se carga solo al abrir el detalle integrado.
 */
export function useAlertDetail(alertId?: string | null) {
  return useQuery({
    queryKey: alertsKeys.detail(alertId ?? 'none'),
    queryFn: () => alertsService.getAlertDetail(alertId as string),
    enabled: Boolean(alertId),
  });
}

/**
 * Tras una mutacion (reconocer, resolver, reabrir, crear incidente), con exito o con 409, se
 * vuelve a pedir el detalle al BFF y se invalida la bandeja. La respuesta de la mutacion viene de
 * ai-validation, sin contexto ni incidente: nunca se escribe en la cache del detalle.
 */
export async function refreshAlertQueries(queryClient: QueryClient, alertId: string) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: alertsKeys.detail(alertId) }),
    queryClient.invalidateQueries({ queryKey: alertsKeys.all }),
  ]);
}

function useAlertMutationCache() {
  const queryClient = useQueryClient();
  return (alertId: string) => refreshAlertQueries(queryClient, alertId);
}

export function useAcknowledgeAlert() {
  const refreshAlert = useAlertMutationCache();

  return useMutation({
    mutationFn: (alertId: string) => alertsService.acknowledgeAlert(alertId),
    // Tambien tras un 409: el estado cambio en el servidor y el detalle debe reflejarlo.
    onSettled: (_result, _error, alertId) => refreshAlert(alertId),
  });
}

export function useResolveAlert() {
  const refreshAlert = useAlertMutationCache();

  return useMutation({
    mutationFn: ({
      alertId,
      payload,
    }: {
      alertId: string;
      payload: ResolveAlertPayload;
    }) => alertsService.resolveAlert(alertId, payload),
    onSettled: (_result, _error, { alertId }) => refreshAlert(alertId),
  });
}

export function useReopenAlert() {
  const refreshAlert = useAlertMutationCache();

  return useMutation({
    mutationFn: ({
      alertId,
      payload,
    }: {
      alertId: string;
      payload: ReopenAlertPayload;
    }) => alertsService.reopenAlert(alertId, payload),
    onSettled: (_result, _error, { alertId }) => refreshAlert(alertId),
  });
}

export function useCreateIncidentFromAlert() {
  const queryClient = useQueryClient();
  const refreshAlert = useAlertMutationCache();

  return useMutation({
    mutationFn: (alertId: string) =>
      alertsService.createIncidentFromAlert(alertId),
    onSuccess: async (_result, alertId) => {
      // Crear el incidente modifica la alerta (linkedIncidentId) y agrega un
      // registro en la bandeja de incidentes.
      await refreshAlert(alertId);
      await queryClient.invalidateQueries({ queryKey: incidentsKeys.all });
      await queryClient.invalidateQueries({
        queryKey: incidentsKeys.bySourceAlert(alertId),
      });
    },
    onError: (_error, alertId) => refreshAlert(alertId),
  });
}