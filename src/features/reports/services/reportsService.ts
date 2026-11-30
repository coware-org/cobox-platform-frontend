import axios from 'axios';
import { attachAuth } from '@/lib';
import { resolveReportsBaseUrl } from '@/config/apiConfig';
import { fleetApi } from '@/services';
import type {
  ReportRun,
  ReportRunDetail,
  ReportTemplate,
  ReportTemplateCode,
  ReportUnit,
  ReportValue,
} from '../types';
import type { UserIdentity } from '../model/driverNames';

export const reportApiClient = axios.create({
  baseURL: resolveReportsBaseUrl(import.meta.env),
  headers: { 'Content-Type': 'application/json' },
  validateStatus: (status) => status < 400,
});

attachAuth(reportApiClient);

type BackendRun = Omit<ReportRun, 'id' | 'supersedesRunId'> & { id: number; supersedesRunId: number | null };
type BackendValue = Omit<ReportValue, 'value' | 'unit'> & { value: number | string | null; unit: string };
type BackendUser = { email?: string | null; firstName?: string | null; lastName?: string | null };

const UNITS: ReportUnit[] = ['count', 'pct', 'hours', 'seconds'];

function toRun(run: BackendRun): ReportRun {
  return { ...run, id: String(run.id), supersedesRunId: run.supersedesRunId == null ? null : String(run.supersedesRunId) };
}

function toValue(value: BackendValue): ReportValue {
  const unit = UNITS.includes(value.unit as ReportUnit) ? (value.unit as ReportUnit) : 'count';
  return { ...value, value: value.value == null ? null : Number(value.value), unit, dims: value.dims ?? {} };
}

function ensureArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === 'object' && 'data' in value && Array.isArray(value.data)) return value.data as T[];
  return [];
}

/** Reportes congelados de report-service. Solo estos cuatro endpoints (spec report-snapshots-web). */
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
    const { data } = await reportApiClient.get<{ run: BackendRun; values: BackendValue[] }>(`/reports/runs/${id}`);
    return { run: toRun(data.run), values: data.values.map(toValue) };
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
