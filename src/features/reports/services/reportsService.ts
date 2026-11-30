import axios from 'axios';
import { attachAuth } from '@/lib';
import { resolveReportsBaseUrl } from '@/config/apiConfig';
import { fleetApi } from '@/services';
import type { ReportRun, ReportRunDetail, ReportTemplate, ReportTemplateCode } from '../types';
import type { UserIdentity } from '@/lib/domain/entities';
import { toNarrative, toRun, toValue, type BackendRun, type BackendValue } from '../model/mappers';
import { fileNameFromDisposition, type ReportDocument } from '../model/pdfPanel';

export const reportApiClient = axios.create({
  baseURL: resolveReportsBaseUrl(import.meta.env),
  headers: { 'Content-Type': 'application/json' },
  validateStatus: (status) => status < 400,
});

attachAuth(reportApiClient);

type BackendUser = { email?: string | null; firstName?: string | null; lastName?: string | null };

function ensureArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === 'object' && 'data' in value && Array.isArray(value.data)) return value.data as T[];
  return [];
}

/** Reportes congelados de report-service (specs report-snapshots-web y report-pdf-web). */
export const reportRunsService = {
  async listTemplates(): Promise<ReportTemplate[]> {
    const { data } = await reportApiClient.get<ReportTemplate[]>('/reports/templates');
    return data;
  },
  async listRuns(template?: ReportTemplateCode): Promise<ReportRun[]> {
    const { data } = await reportApiClient.get<BackendRun[]>('/reports/runs', {
      params: { template: template || undefined, limit: 100 },
    });
    return data.map(toRun);
  },
  async requestRun(template: ReportTemplateCode, periodStart: string): Promise<ReportRun> {
    const { data } = await reportApiClient.post<BackendRun>('/reports/runs', { template, periodStart });
    return toRun(data);
  },
  async getRun(id: string): Promise<ReportRunDetail> {
    const { data } = await reportApiClient.get<{ run: BackendRun; values: BackendValue[]; narrative?: unknown }>(`/reports/runs/${id}`);
    return { run: toRun(data.run), values: data.values.map(toValue), narrative: toNarrative(data.narrative) };
  },
  async getDocument(id: string): Promise<ReportDocument> {
    const { data } = await reportApiClient.get<ReportDocument>(`/reports/runs/${id}/document`);
    return data;
  },
  async requestDocument(id: string): Promise<ReportDocument> {
    const { data } = await reportApiClient.post<ReportDocument>(`/reports/runs/${id}/document`);
    return data;
  },
  async getPdf(id: string): Promise<{ bytes: ArrayBuffer; fileName: string }> {
    const response = await reportApiClient.get<ArrayBuffer>(`/reports/runs/${id}/pdf`, { responseType: 'arraybuffer' });
    const disposition = response.headers['content-disposition'] as string | undefined;
    return { bytes: response.data, fileName: fileNameFromDisposition(disposition, `reporte-${id}.pdf`) };
  },
};

/** Usuarios de iam, solo para poner nombre a los conductores (requisito 4.5). */
export const reportUsersService = {
  async getUsers(): Promise<UserIdentity[]> {
    const { data } = await fleetApi.get<unknown>('/api/v1/users');
    return ensureArray<BackendUser>(data).map((user) => ({
      email: user.email ?? null,
      firstName: user.firstName ?? null,
      lastName: user.lastName ?? null,
    }));
  },
};
