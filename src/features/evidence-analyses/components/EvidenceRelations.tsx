import { DetailList, DrawerSection, EmptyState, EntityLink, EntityName, StatusBadge } from '@/components/ui';
import { ActedBy } from '@/features/alerts/components/ActedBy';
import { alertContextLabels } from '@/features/alerts/services/alertDetailState';
import { formatDateTime } from '@/lib/format';
import { alertTypeLabel } from '@/utils/smartvisionLabels';
import { ALERTS_SECTION, alertsSummary, personLabel } from '../model/history';
import type { EvidenceAlert, EvidenceAnalysis, EvidenceAnalysisDetailView } from '../types';

/** Conductor, vehículo, ruta y orden de la evidencia con su nombre humano (R11.1, U14). */
export function EvidenceContext({ analysis }: { analysis: EvidenceAnalysisDetailView }) {
  const labels = alertContextLabels(analysis);
  return (
    <DrawerSection title="Contexto operativo">
      <DetailList
        columns={2}
        items={[
          {
            label: 'Conductor',
            value: analysis.driverId ? (
              <EntityName kind="driver" id={analysis.driverId} label={personLabel(analysis.driverName)} showSecondary />
            ) : (
              labels.driver
            ),
          },
          {
            label: 'Vehículo',
            value: analysis.vehicleId ? <EntityLink kind="vehicle" id={analysis.vehicleId} label={analysis.vehiclePlate} /> : labels.vehicle,
          },
          {
            label: 'Ruta',
            value: analysis.routeId ? <EntityLink kind="route" id={analysis.routeId} label={analysis.routeTitle} /> : labels.route,
          },
          {
            label: 'Orden',
            value: analysis.orderId ? <EntityLink kind="order" id={analysis.orderId} label={analysis.orderLabel} /> : labels.order,
          },
        ]}
      />
    </DrawerSection>
  );
}

function AlertItem({ alert }: { alert: EvidenceAlert }) {
  return (
    <li className="space-y-3 rounded-lg border border-border p-3" data-alert-id={alert.alertId}>
      <div className="flex flex-wrap items-center gap-2">
        <EntityLink kind="alert" id={alert.alertId} label={alertTypeLabel(alert.type, alert.message, alert.messageCode)} />
        <StatusBadge domain="alert.severity" value={alert.severity} size="sm" />
        <StatusBadge domain="alert.status" value={alert.status} size="sm" />
      </div>
      <DetailList
        columns={2}
        items={[
          { label: 'Levantada', value: formatDateTime(alert.createdAt) },
          {
            label: 'Incidente',
            value: alert.linkedIncidentId ? (
              <EntityLink kind="incident" id={alert.linkedIncidentId} />
            ) : (
              <span className="text-text-muted">Sin incidente</span>
            ),
          },
          {
            label: 'Reconocida',
            value: (
              <>
                {formatDateTime(alert.acknowledgedAt)}
                <ActedBy value={alert.acknowledgedBy} />
              </>
            ),
            hidden: !alert.acknowledgedAt,
          },
          {
            label: 'Resuelta',
            value: (
              <>
                {formatDateTime(alert.resolvedAt)}
                <ActedBy value={alert.resolvedBy} />
              </>
            ),
            hidden: !alert.resolvedAt,
          },
          {
            label: 'Reabierta',
            value: (
              <>
                {formatDateTime(alert.reopenedAt)}
                <ActedBy value={alert.reopenedBy} />
              </>
            ),
            hidden: !alert.reopenedAt,
          },
        ]}
      />
    </li>
  );
}

export type EvidenceAlertsProps = {
  /** La fila de la lista, que trae las alertas; null si la lista no la incluye. */
  row: EvidenceAnalysis | null;
  /** La lista todavía carga: sus alertas llegarán con ella. */
  loading: boolean;
};

/**
 * Las alertas que la IA levantó sobre la evidencia, con su incidente y quién las atendió (U12, U14).
 * Salen de la fila del BFF: si la lista no la trae o no pudo leerlas, "No disponible", nunca "Sin
 * alertas" (U02).
 */
export function EvidenceAlerts({ row, loading }: EvidenceAlertsProps) {
  const unavailableReason = row?.degradedSections?.find((section) => section.section === ALERTS_SECTION)?.reason;
  return (
    <DrawerSection title="Alertas e incidente" description="Lo que la IA levantó sobre esta evidencia y cómo se atendió">
      {loading && !row ? (
        <div className="space-y-2" aria-hidden="true">
          <div className="h-4 w-2/3 animate-pulse rounded bg-surface-muted" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-surface-muted" />
        </div>
      ) : !row ? (
        <EmptyState
          variant="unavailable"
          compact
          reason="Las alertas salen de la lista de evidencias, que no se pudo cargar o no incluye esta evidencia con los filtros actuales."
        />
      ) : unavailableReason ? (
        <EmptyState variant="unavailable" compact reason={unavailableReason} />
      ) : row.alerts.length === 0 ? (
        <EmptyState variant="no-data" compact title="Sin alertas" description="La IA no levantó ninguna alerta sobre esta evidencia." />
      ) : (
        <ul className="space-y-3">
          {row.alerts.map((alert) => (
            <AlertItem key={alert.alertId} alert={alert} />
          ))}
        </ul>
      )}
    </DrawerSection>
  );
}

/**
 * Bajo el título del panel: cuántas alertas tiene la evidencia y su incidente, con enlace. Así se
 * llega a la alerta o al incidente sin bajar hasta la sección (T4, U12).
 */
export function EvidenceLinksSummary({ row }: { row: EvidenceAnalysis | null }) {
  if (!row) return null;
  const unavailable = row.degradedSections?.some((section) => section.section === ALERTS_SECTION) ?? false;
  const incidents = unavailable ? [] : [...new Set(row.alerts.map((alert) => alert.linkedIncidentId).filter((id): id is string => Boolean(id)))];
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span>Alertas: {alertsSummary(row.alerts, unavailable).toLowerCase()}</span>
      {incidents.map((id) => (
        <span key={id}>
          · <EntityLink kind="incident" id={id} />
        </span>
      ))}
    </span>
  );
}
