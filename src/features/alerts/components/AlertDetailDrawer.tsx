import { useState } from 'react';
import { isAxiosError } from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCheck, History, Inbox, Plus, RotateCcw } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  DegradedNotice,
  DetailList,
  Drawer,
  DrawerSection,
  EmptyState,
  EntityLink,
  EntityName,
  StatusBadge,
  useToast,
} from '@/components/ui';
import { EvidenceAnalysisDetail } from '@/features/evidence-analyses/components';
import { incidentPath } from '@/features/incidents/navigation';
import { formatDateTime } from '@/lib/format';
import type { DegradedSection } from '@/types';
import { apiErrorMessage, conflictIncidentId } from '@/utils/apiError';
import { alertMessageText, alertTypeLabel, incidentTypeLabel } from '@/utils/smartvisionLabels';
import type { Alert, AlertDetail } from '../types';
import {
  alertActor,
  ALERT_NOTE_MAX,
  ALERT_NOTE_MIN,
  CREATE_INCIDENT_CONFIRMATION,
  alertActions,
  alertContextLabels,
  createIncidentAction,
  createIncidentOutcome,
} from '../services/alertDetailState';
import {
  useAcknowledgeAlert,
  useAlertDetail,
  useCreateIncidentFromAlert,
  useReopenAlert,
  useResolveAlert,
} from '../hooks';

type AlertDetailDrawerProps = {
  alertId: string;
  /** Fila del listado: permite pintar de inmediato mientras carga el detalle. */
  fallbackAlert?: Alert | null;
  onClose: () => void;
};

const SECTION_LABELS: Record<string, string> = {
  'smartvision.analysis': 'Análisis de la evidencia',
  incident: 'Incidente vinculado',
  context: 'Conductor, vehículo, ruta y orden',
};

const NOTE = { required: true, minLength: ALERT_NOTE_MIN, maxLength: ALERT_NOTE_MAX } as const;

const TEXT_LINK =
  'inline-flex items-center gap-1 rounded text-sm font-medium text-brand underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

function sectionReason(sections: DegradedSection[] | undefined, section: string): string | null {
  return sections?.find((item) => item.section === section)?.reason ?? null;
}

/** "Por Ana Rojas" o "Cerrada por el incidente 9a4e1f72", nunca el subject (ux-foundations R11.3, U14). */
function ActedBy({ value }: { value: string | null | undefined }) {
  const actor = alertActor(value);
  if (!actor) return null;
  return (
    <span className="block text-xs text-text-muted">
      {actor.kind === 'incident' ? (
        <>
          Cerrada por el incidente <EntityLink kind="incident" id={actor.id} label={actor.id.slice(0, 8)} />
        </>
      ) : (
        <>
          Por <EntityName kind="user" id={actor.ref} />
        </>
      )}
    </span>
  );
}

function SkeletonLines({ count = 2 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="h-6 animate-pulse rounded-md bg-surface-muted" />
      ))}
    </div>
  );
}

/**
 * Detalle de una alerta en el panel lateral único (ux-foundations R8.2): el título es el tipo de
 * alerta, nunca su UUID, que queda en "Detalles técnicos". Lee el detalle del BFF; la fila del
 * listado solo se usa mientras carga.
 */
export function AlertDetailDrawer({ alertId, fallbackAlert, onClose }: AlertDetailDrawerProps) {
  const [dialog, setDialog] = useState<'resolve' | 'reopen' | 'incident' | null>(null);
  const closeDialog = () => setDialog(null);

  const { toast } = useToast();
  const navigate = useNavigate();

  const detailQuery = useAlertDetail(alertId);
  const detail: AlertDetail | null = detailQuery.data ?? null;
  const alert: Alert | AlertDetail | null = detail ?? fallbackAlert ?? null;
  const evidenceId = alert?.evidenceId ?? null;
  const incident = detail?.incident ?? null;
  const degraded = detail?.degradedSections ?? [];
  const analysisReason = sectionReason(degraded, 'smartvision.analysis');
  const incidentReason = sectionReason(degraded, 'incident');

  const acknowledgeMutation = useAcknowledgeAlert();
  const resolveMutation = useResolveAlert();
  const reopenMutation = useReopenAlert();
  const createIncidentMutation = useCreateIncidentFromAlert();

  const isMutating =
    acknowledgeMutation.isPending ||
    resolveMutation.isPending ||
    reopenMutation.isPending ||
    createIncidentMutation.isPending;

  const isAlertMissing = isAxiosError(detailQuery.error) && detailQuery.error.response?.status === 404;
  const linkedIncidentId = incident?.incidentId ?? alert?.linkedIncidentId ?? null;

  const goToIncident = (incidentId: string | null) => {
    navigate(incidentId ? incidentPath(incidentId) : `/incidents?sourceAlertId=${encodeURIComponent(alertId)}`);
  };

  const handleAcknowledge = async () => {
    try {
      await acknowledgeMutation.mutateAsync(alertId);
      toast({ title: 'Alerta reconocida', type: 'success' });
    } catch (error) {
      toast({ title: apiErrorMessage(error, 'No se pudo reconocer la alerta'), type: 'error' });
    }
  };

  const handleResolve = async (notes?: string) => {
    try {
      await resolveMutation.mutateAsync({ alertId, payload: { resolutionNotes: notes ?? '' } });
      closeDialog();
      toast({ title: 'Alerta resuelta', type: 'success' });
    } catch (error) {
      toast({ title: apiErrorMessage(error, 'No se pudo resolver la alerta'), type: 'error' });
    }
  };

  const handleReopen = async (notes?: string) => {
    try {
      await reopenMutation.mutateAsync({ alertId, payload: { notes: notes ?? '' } });
      closeDialog();
      toast({ title: 'Alerta reabierta', type: 'success' });
    } catch (error) {
      toast({ title: apiErrorMessage(error, 'No se pudo reabrir la alerta'), type: 'error' });
    }
  };

  // "Ir al incidente" navega sin confirmar; esta confirmación es solo para crear o vincular.
  const handleCreateIncident = async () => {
    try {
      const outcome = createIncidentOutcome(await createIncidentMutation.mutateAsync(alertId));
      closeDialog();
      toast({ title: outcome.title, type: 'success' });
      goToIncident(outcome.incidentId);
    } catch (error) {
      toast({ title: apiErrorMessage(error, 'No se pudo crear el incidente desde la alerta'), type: 'error' });
      // Un 409 con el incidente existente en el cuerpo lleva a ese incidente.
      const existing = conflictIncidentId(error);
      if (existing) {
        closeDialog();
        goToIncident(existing);
      }
    }
  };

  const hasIncident = Boolean(linkedIncidentId);
  const { canAcknowledge, canResolve, canReopen } = alertActions(alert?.status);
  const incidentAction = createIncidentAction(alert?.status, hasIncident);
  const message = alert ? alertMessageText(alert.messageCode, alert.messageParams, alert.message) : null;
  const context = alert ? alertContextLabels(alert) : null;
  const title = alert ? alertTypeLabel(alert.type, alert.message, alert.messageCode) : 'Alerta';
  // El "por qué" de la tarjeta de IA ya repite el mensaje; aquí solo si no hay análisis que mostrar.
  const showsAnalysis = Boolean(evidenceId && detail?.analysis);

  return (
    <>
      <Drawer
        open
        title={title}
        onClose={onClose}
        subtitle={
          alert ? (
            <span className="flex flex-wrap items-center gap-2">
              <StatusBadge domain="alert.status" value={alert.status} size="sm" />
              <StatusBadge domain="alert.severity" value={alert.severity} size="sm" />
              <span>Recibida el {formatDateTime(alert.createdAt)}</span>
            </span>
          ) : null
        }
        footer={
          alert ? (
            <div className="space-y-2">
              <p className="text-xs text-text-muted">
                Las acciones cambian el estado de la alerta. El análisis de la evidencia y el incidente conservan
                su estado propio.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  className="flex-auto whitespace-nowrap"
                  disabled={!canAcknowledge || isMutating}
                  onClick={handleAcknowledge}
                >
                  {acknowledgeMutation.isPending ? 'Reconociendo…' : 'Reconocer'}
                </Button>
                {canReopen ? (
                  <Button
                    variant="secondary"
                    className="flex-auto whitespace-nowrap"
                    disabled={isMutating}
                    onClick={() => setDialog('reopen')}
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Reabrir
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    className="flex-auto whitespace-nowrap"
                    disabled={!canResolve || isMutating}
                    onClick={() => setDialog('resolve')}
                  >
                    <CheckCheck className="h-4 w-4" aria-hidden="true" />
                    Resolver
                  </Button>
                )}
                <Button
                  className="flex-auto whitespace-nowrap"
                  disabled={incidentAction.disabled || isMutating}
                  aria-describedby={incidentAction.reason ? 'create-incident-reason' : undefined}
                  title={incidentAction.reason ?? undefined}
                  onClick={() => (hasIncident ? goToIncident(linkedIncidentId) : setDialog('incident'))}
                >
                  {hasIncident ? <Inbox className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                  {incidentAction.label}
                </Button>
              </div>
              {incidentAction.reason ? (
                <p id="create-incident-reason" className="text-xs text-status-warning-fg">
                  {incidentAction.reason}
                </p>
              ) : null}
            </div>
          ) : null
        }
      >
        <DrawerSection title="Alerta">
          {detailQuery.isLoading && !alert ? <SkeletonLines /> : null}

          {detailQuery.isError && !alert ? (
            <EmptyState
              variant="unavailable"
              compact
              title={isAlertMissing ? 'Alerta no encontrada' : 'No disponible'}
              reason={
                isAlertMissing
                  ? 'La alerta no existe o ya no está disponible.'
                  : apiErrorMessage(detailQuery.error, 'No se pudo cargar el detalle de la alerta.')
              }
              action={{ onClick: () => void detailQuery.refetch() }}
            />
          ) : null}

          {alert && context ? (
            <>
              <DetailList
                columns={2}
                items={[
                  { label: 'Conductor', value: context.driver },
                  { label: 'Vehículo', value: context.vehicle },
                  { label: 'Ruta', value: context.route },
                  { label: 'Orden', value: context.order },
                  {
                    label: 'Reconocida',
                    value: (
                      <>
                        {formatDateTime(alert.acknowledgedAt)}
                        <ActedBy value={detail?.acknowledgedBy} />
                      </>
                    ),
                    hidden: !alert.acknowledgedAt,
                  },
                  {
                    label: 'Resuelta',
                    value: (
                      <>
                        {formatDateTime(alert.resolvedAt)}
                        <ActedBy value={detail?.resolvedBy} />
                      </>
                    ),
                    hidden: !alert.resolvedAt,
                  },
                ]}
              />
              <DetailList
                items={[
                  { label: 'Mensaje', value: message, hidden: !message || showsAnalysis },
                  { label: 'Notas de resolución', value: detail?.resolutionNotes, hidden: !detail?.resolutionNotes },
                  {
                    label: `Reabierta el ${formatDateTime(detail?.reopenedAt)}`,
                    value: (
                      <>
                        {detail?.reopenNotes ?? 'Sin nota registrada.'}
                        <ActedBy value={detail?.reopenedBy} />
                      </>
                    ),
                    hidden: !detail?.reopenedAt,
                  },
                ]}
              />
              <DegradedNotice sections={degraded} labels={SECTION_LABELS} title="Parte del detalle no está disponible" />
            </>
          ) : null}
        </DrawerSection>

        <DrawerSection
          title="Evidencia y análisis de IA"
          actions={
            evidenceId ? (
              <Link to={`/evidence-analyses?evidenceId=${encodeURIComponent(evidenceId)}`} className={TEXT_LINK}>
                <History className="h-4 w-4" aria-hidden="true" />
                Ver en Evidencias
              </Link>
            ) : null
          }
        >
          {alert && !evidenceId ? (
            <EmptyState variant="no-data" compact title="Esta alerta no tiene evidencia asociada." />
          ) : (
            <EvidenceAnalysisDetail
              evidenceId={evidenceId}
              context="alert"
              alert={alert}
              analysis={detail?.analysis ?? null}
              isLoading={detailQuery.isLoading}
              error={detail ? null : detailQuery.error}
              onRetry={() => void detailQuery.refetch()}
              emptyMessage={
                analysisReason
                  ? `No se pudo leer el análisis de esta evidencia: ${analysisReason}`
                  : 'Esta evidencia aún no tiene un análisis de IA registrado.'
              }
            />
          )}
        </DrawerSection>

        <DrawerSection title="Incidente vinculado" description="Su estado es propio, independiente del de la alerta">
          {detailQuery.isLoading ? <SkeletonLines /> : null}

          {incident ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge domain="incident.status" value={incident.status} size="sm" />
                {incident.severity ? <StatusBadge domain="incident.severity" value={incident.severity} size="sm" /> : null}
              </div>
              <DetailList
                columns={2}
                items={[
                  { label: 'Tipo de incidente', value: incidentTypeLabel(incident.type) },
                  { label: 'Reportado', value: formatDateTime(incident.reportedAt) },
                  { label: 'Resuelto', value: formatDateTime(incident.resolvedAt), hidden: !incident.resolvedAt },
                ]}
              />
              <Button variant="secondary" className="w-full" onClick={() => goToIncident(incident.incidentId)}>
                Ir al incidente
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </>
          ) : null}

          {!detailQuery.isLoading && !incident && incidentReason ? (
            <EmptyState
              variant="unavailable"
              compact
              reason={`No se pudo consultar el incidente de esta alerta: ${incidentReason}`}
              action={{ onClick: () => void detailQuery.refetch() }}
            />
          ) : null}

          {!detailQuery.isLoading && !incident && !incidentReason ? (
            <EmptyState variant="no-data" compact title="Esta alerta todavía no tiene un incidente vinculado." />
          ) : null}
        </DrawerSection>

        <details className="rounded-lg border border-border p-3">
          <summary className="cursor-pointer text-xs font-medium text-text-muted">Detalles técnicos</summary>
          <DetailList
            className="mt-3"
            items={[
              { label: 'Identificador de la alerta', value: <span className="font-mono text-xs break-all">{alertId}</span> },
              {
                label: 'Identificador del incidente',
                value: <span className="font-mono text-xs break-all">{linkedIncidentId}</span>,
                hidden: !linkedIncidentId,
              },
            ]}
          />
        </details>
      </Drawer>

      <ConfirmDialog
        open={dialog === 'resolve'}
        onClose={closeDialog}
        onConfirm={handleResolve}
        title="Resolver alerta"
        body="La alerta queda resuelta. Cuenta qué hiciste para que quede en su historial."
        confirmLabel={resolveMutation.isPending ? 'Resolviendo…' : 'Resolver alerta'}
        note={{ ...NOTE, label: 'Notas de resolución' }}
        pending={resolveMutation.isPending}
      />

      <ConfirmDialog
        open={dialog === 'reopen'}
        onClose={closeDialog}
        onConfirm={handleReopen}
        title="Reabrir alerta"
        body="La alerta vuelve a quedar abierta y se borra su resolución anterior. Explica por qué se reabre."
        confirmLabel={reopenMutation.isPending ? 'Reabriendo…' : 'Reabrir alerta'}
        note={{ ...NOTE, label: 'Motivo de la reapertura' }}
        pending={reopenMutation.isPending}
      />

      <ConfirmDialog
        open={dialog === 'incident' && !hasIncident}
        onClose={closeDialog}
        onConfirm={handleCreateIncident}
        title={CREATE_INCIDENT_CONFIRMATION.title}
        body={
          <div className="space-y-2">
            <p>{CREATE_INCIDENT_CONFIRMATION.intro}</p>
            <ul className="list-disc space-y-1 pl-5">
              {CREATE_INCIDENT_CONFIRMATION.outcomes.map((outcome) => (
                <li key={outcome}>{outcome}</li>
              ))}
            </ul>
            <p className="text-text-muted">{CREATE_INCIDENT_CONFIRMATION.after}</p>
          </div>
        }
        confirmLabel={createIncidentMutation.isPending ? 'Procesando…' : CREATE_INCIDENT_CONFIRMATION.confirmLabel}
        pending={createIncidentMutation.isPending}
      />
    </>
  );
}
