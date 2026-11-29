import axios from 'axios';
import { attachAuth } from '@/lib';
import { resolveReportsBaseUrl } from '@/config/apiConfig';
import type { IncidentReportMetric, ReportMetric } from '../types';

export const reportApiClient = axios.create({
  baseURL: resolveReportsBaseUrl(import.meta.env),
  headers: { 'Content-Type': 'application/json' },
  validateStatus: (status) => status < 400,
});

attachAuth(reportApiClient);

export const reportsService = {
  getIncidentMetrics: () => reportApiClient.get<IncidentReportMetric[]>('/reports/incidents'),
  getOperationsMetrics: () => reportApiClient.get<ReportMetric[]>('/reports/operations'),
  getSmartVisionMetrics: () => reportApiClient.get<ReportMetric[]>('/reports/smartvision'),
  getMaintenanceMetrics: () => reportApiClient.get<ReportMetric[]>('/reports/maintenance'),
  getFleetMetrics: () => reportApiClient.get<ReportMetric[]>('/reports/fleet'),
  getDeliveriesMetrics: () => reportApiClient.get<ReportMetric[]>('/reports/deliveries'),
};
