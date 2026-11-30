import { fleetApi } from '@/services';
import { unwrapBffResource } from '@/utils';
import type {
  Alert,
  AlertDetail,
  AlertStatus,
  AlertsSummary,
  CreateIncidentFromAlertResult,
  ReopenAlertPayload,
  ResolveAlertPayload,
} from '../types';

import { mapAlerts, toAlert, toAlertDetail } from './alertMappers';

function unwrapResource(data: unknown, keys: string[]): Record<string, unknown> | null {
  return unwrapBffResource(data, keys);
}

export const alertsService = {
  async getAlerts(status?: AlertStatus): Promise<AlertsSummary> {
    const { data } = await fleetApi.get<unknown>(
      '/api/v1/desktop/smartvision/alerts',
      { params: status ? { status } : undefined },
    );
    return mapAlerts(data);
  },

  /**
   * Detalle de la alerta desde el BFF (R1.5): alerta, analisis, incidente vinculado y el mismo
   * `context` que la fila del listado. Las mutaciones siguen yendo a ai-validation.
   */
  async getAlertDetail(alertId: string): Promise<AlertDetail> {
    const { data } = await fleetApi.get<unknown>(
      `/api/v1/desktop/smartvision/alerts/${encodeURIComponent(alertId)}`,
    );
    const resource = unwrapBffResource(data);

    if (!resource || resource.alert == null) {
      throw new Error(
        'El detalle de la alerta llego vacio o con un formato no reconocido.',
      );
    }

    return toAlertDetail(resource);
  },

  async acknowledgeAlert(alertId: string): Promise<Alert> {
    const { data } = await fleetApi.patch<unknown>(
      `/api/v1/ai-validation/alerts/${alertId}/acknowledge`,
    );
    const resource = unwrapResource(data, ['value', 'data', 'alert', 'resource']);
    return toAlert(resource ?? { alertId, status: 'ACKNOWLEDGED' });
  },

  async resolveAlert(
    alertId: string,
    payload: ResolveAlertPayload,
  ): Promise<Alert> {
    const { data } = await fleetApi.patch<unknown>(
      `/api/v1/ai-validation/alerts/${alertId}/resolve`,
      { notes: payload.resolutionNotes },
    );
    const resource = unwrapResource(data, ['value', 'data', 'alert', 'resource']);
    return toAlert(resource ?? { alertId, status: 'RESOLVED' });
  },

  /** RESOLVED vuelve a OPEN con una nota obligatoria (R8.2). 409 si la alerta no esta resuelta. */
  async reopenAlert(alertId: string, payload: ReopenAlertPayload): Promise<Alert> {
    const { data } = await fleetApi.patch<unknown>(
      `/api/v1/ai-validation/alerts/${alertId}/reopen`,
      { notes: payload.notes },
    );
    const resource = unwrapResource(data, ['value', 'data', 'alert', 'resource']);
    return toAlert(resource ?? { alertId, status: 'OPEN' });
  },

  async createIncidentFromAlert(
    alertId: string,
  ): Promise<CreateIncidentFromAlertResult> {
    const response = await fleetApi.post<unknown>(
      `/api/v1/ai-validation/alerts/${alertId}/incident`,
    );
    const resource =
      unwrapResource(response.data, ['value', 'data', 'incident', 'resource']) ?? {};

    const incidentId = String(resource.id ?? resource.incidentId ?? '');
    const incidentUuid = String(
      resource.incidentId ?? resource.incidentUuid ?? incidentId,
    );
    const created =
      resource.created === true ||
      resource.alreadyExists === false ||
      response.status === 201;

    return { incidentId, incidentUuid, created };
  },
};