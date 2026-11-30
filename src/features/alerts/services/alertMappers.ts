import { degradedSections, numberField, operationalContext, record, resourceList, rowDegradedSections, textField, uniqueDegradedSections } from '../../../utils/smartvision.ts';
import { toAiEvidenceAnalysisView } from '../../evidence-analyses/services/evidenceMappers.ts';
import type { Alert, AlertDetail, AlertStatus, AlertsSummary, LinkedIncidentSummary } from '../types';

function messageParams(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? { ...(value as Record<string, unknown>) } : {};
}

export function toAlert(data: unknown): Alert {
  const outer = record(data);
  const source = outer.alert == null ? outer : record(outer.alert);
  const analysis = record(outer.analysis);
  const alertId = textField(source, 'alertId');
  if (!alertId) throw new Error('La alerta recibida no tiene un identificador.');
  return {
    id: numberField(source, 'id'), alertId,
    evidenceId: textField(source, 'clientEvidenceId', 'evidenceId') ?? textField(analysis, 'clientEvidenceId'),
    status: textField(source, 'status') as AlertStatus,
    severity: textField(source, 'severity') as Alert['severity'],
    type: textField(source, 'type'),
    message: textField(source, 'message'),
    messageCode: textField(source, 'messageCode'),
    messageParams: messageParams(source.messageParams),
    ...operationalContext(outer, { ...analysis, ...source }),
    evidenceUrl: textField(source, 'evidenceUrl'),
    analysisSummary: textField(analysis, 'validationSummary') ?? textField(source, 'analysisSummary'),
    createdAt: textField(source, 'createdAt') ?? '',
    acknowledgedAt: textField(source, 'acknowledgedAt'),
    resolvedAt: textField(source, 'resolvedAt'),
    linkedIncidentId: textField(source, 'linkedIncidentId', 'linkedIncidentUuid'),
    degradedSections: rowDegradedSections(outer),
  };
}

function toLinkedIncident(value: unknown): LinkedIncidentSummary | null {
  const incident = record(value);
  const incidentId = textField(incident, 'incidentId');
  if (!incidentId) return null;
  return {
    id: numberField(incident, 'id'),
    incidentId,
    type: textField(incident, 'type'),
    sourceType: textField(incident, 'sourceType'),
    status: textField(incident, 'status') ?? 'OPEN',
    severity: textField(incident, 'severity'),
    reportedAt: textField(incident, 'reportedAt'),
    resolvedAt: textField(incident, 'resolvedAt'),
  };
}

/** `SmartVisionAlertDetailResource` del BFF. La fila del listado es un subconjunto: no se fusionan. */
export function toAlertDetail(data: unknown): AlertDetail {
  const outer = record(data);
  const source = outer.alert == null ? outer : record(outer.alert);
  const base = toAlert(data);
  const analysis = outer.analysis == null ? null : {
    ...toAiEvidenceAnalysisView(outer.analysis),
    ...operationalContext(outer, record(outer.analysis)),
    degradedSections: base.degradedSections,
  };
  return {
    ...base,
    resolutionNotes: textField(source, 'resolutionNotes'),
    acknowledgedBy: textField(source, 'acknowledgedBy'),
    resolvedBy: textField(source, 'resolvedBy'),
    reopenedAt: textField(source, 'reopenedAt'),
    reopenedBy: textField(source, 'reopenedBy'),
    reopenNotes: textField(source, 'reopenNotes'),
    analysis,
    incident: toLinkedIncident(outer.incident),
  };
}

export function mapAlerts(data: unknown): AlertsSummary {
  const alerts = resourceList(data, 'alerts').map(toAlert);
  return {
    alerts,
    degradedSections: uniqueDegradedSections([...degradedSections(data), ...alerts.flatMap((alert) => alert.degradedSections ?? [])]),
  };
}
