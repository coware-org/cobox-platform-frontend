import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useNavigate } from 'react-router-dom';
import {
  BrainCircuit,
  CheckCheck,
  History,
  Inbox,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  DetailDrawer,
  DetailField,
  DetailSection,
} from '@/components/common';
import { Button, Skeleton, useToast } from '@/components/ui';
import { EvidenceAnalysisDetail } from '@/features/evidence-analyses/components';
import {
  IncidentSeverityBadge,
  IncidentStatusBadge,
} from '@/features/incidents/components';
import { incidentPath } from '@/features/incidents/navigation';
import type { IncidentSeverity, IncidentStatus } from '@/features/incidents/types';
import type { DegradedSection } from '@/types';
import { apiErrorMessage, conflictIncidentId } from '@/utils/apiError';
import { alertMessageText, alertTypeLabel, incidentTypeLabel } from '@/utils/smartvisionLabels';
import type { Alert, AlertDetail } from '../types';
import { alertActions, createIncidentAction, createIncidentOutcome, resolvedByLabel } from '../services/alertDetailState';
import {
  useAcknowledgeAlert,
  useAlertDetail,
  useCreateIncidentFromAlert,
  useReopenAlert,
  useResolveAlert,
} from '../hooks';
import { AlertSeverityBadge } from './AlertSeverityBadge';
import { AlertStatusBadge } from './AlertStatusBadge';
import { CreateIncidentFromAlertDialog } from './CreateIncidentFromAlertDialog';
import { ReopenAlertDialog } from './ReopenAlertDialog';
import { ResolveAlertDialog } from './ResolveAlertDialog';

type AlertDetailDrawerProps = {
  alertId: string;
  /** Fila del listado: permite pintar de inmediato mientras carga el detalle. */
  fallbackAlert?: Alert | null;
  onClose: () => void;
};

function formatDate(value?: string | null) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function sectionReason(sections: DegradedSection[] | undefined, section: string): string | null {
  return sections?.find((item) => item.section === section)?.reason ?? null;
}

function contextValue(text: string | null, id: number | null, prefix: string) {
  return text ?? (id ? `${prefix} #${id}` : '-');
}

export function AlertDetailDrawer({
  alertId,
  fallbackAlert,
  onClose,
}: AlertDetailDrawerProps) {
  const [isResolveOpen, setIsResolveOpen] = useState(false);
  const [isCreateIncidentOpen, setIsCreateIncidentOpen] = useState(false);
  const [isReopenOpen, setIsReopenOpen] = useState(false);

  const { toast } = useToast();
  const navigate = useNavigate();

  // El detalle del BFF lleva todo lo de la fila (mismo context) mas el
  // analisis y el incidente: la fila solo se usa mientras carga.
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
      toast({
        title: apiErrorMessage(error, 'Error al reconocer la alerta'),
        type: 'error',
      });
    }
  };

  const handleResolve = async (notes: string) => {
    try {
      await resolveMutation.mutateAsync({
        alertId,
        payload: { resolutionNotes: notes },
      });
      setIsResolveOpen(false);
      toast({ title: 'Alerta resuelta correctamente', type: 'success' });
    } catch (error) {
      toast({
        title: apiErrorMessage(error, 'Error al resolver la alerta'),
        type: 'error',
      });
    }
  };

  const handleReopen = async (notes: string) => {
    try {
      await reopenMutation.mutateAsync({ alertId, payload: { notes } });
      setIsReopenOpen(false);
      toast({ title: 'Alerta reabierta', type: 'success' });
    } catch (error) {
      toast({
        title: apiErrorMessage(error, 'Error al reabrir la alerta'),
        type: 'error',
      });
    }
  };

  const handleCreateIncident = async () => {
    if (linkedIncidentId) {
      setIsCreateIncidentOpen(false);
      goToIncident(linkedIncidentId);
      return;
    }

    try {
      const outcome = createIncidentOutcome(await createIncidentMutation.mutateAsync(alertId));
      setIsCreateIncidentOpen(false);
      toast({ title: outcome.title, type: 'success' });
      goToIncident(outcome.incidentId);
    } catch (error) {
      toast({
        title: apiErrorMessage(error, 'Error al crear el incidente desde la alerta'),
        type: 'error',
      });
      // Un 409 con el incidente existente en el cuerpo lleva a ese incidente.
      const existing = conflictIncidentId(error);
      if (existing) {
        setIsCreateIncidentOpen(false);
        goToIncident(existing);
      }
    }
  };

  const hasIncident = Boolean(linkedIncidentId);
  const { canAcknowledge, canResolve, canReopen } = alertActions(alert?.status);
  const incidentAction = createIncidentAction(alert?.status, hasIncident);
  const message = alert ? alertMessageText(alert.messageCode, alert.messageParams, alert.message) : null;
  const resolvedBy = resolvedByLabel(detail?.resolvedBy);

  return (
    <>
      <DetailDrawer
        title="Detalle de alerta"
        subtitle={
          <span className="font-mono break-all">{alertId}</span>
        }
        onClose={onClose}
        footer={
          alert ? (
            <div className="space-y-2">
              <p className="text-xs text-gray-500">
                Las acciones modifican el estado de la alerta. El analisis de
                evidencia y el incidente conservan su estado propio.
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                <Button
                  variant="secondary"
                  className="w-full"
                  disabled={!canAcknowledge || isMutating}
                  onClick={handleAcknowledge}
                >
                  {acknowledgeMutation.isPending ? 'Reconociendo...' : 'Reconocer'}
                </Button>
                {canReopen ? (
                  <Button
                    variant="secondary"
                    className="w-full"
                    disabled={isMutating}
                    onClick={() => setIsReopenOpen(true)}
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reabrir
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    className="w-full"
                    disabled={!canResolve || isMutating}
                    onClick={() => setIsResolveOpen(true)}
                  >
                    <CheckCheck className="h-4 w-4" />
                    Resolver
                  </Button>
                )}
                <Button
                  className="w-full"
                  disabled={incidentAction.disabled || isMutating}
                  aria-describedby={incidentAction.reason ? 'create-incident-reason' : undefined}
                  title={incidentAction.reason ?? undefined}
                  onClick={() => setIsCreateIncidentOpen(true)}
                >
                  {hasIncident ? (
                    <Inbox className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {incidentAction.label}
                </Button>
              </div>
              {incidentAction.reason ? (
                <p id="create-incident-reason" className="text-xs text-amber-800">
                  {incidentAction.reason}
                </p>
              ) : null}
            </div>
          ) : null
        }
      >
        {/* ALERTA */}
        <DetailSection title="Alerta">
          {detailQuery.isLoading && !alert ? (
            <div className="space-y-3">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-24" />
            </div>
          ) : null}

          {detailQuery.isError && !alert ? (
            <div className="space-y-3 rounded-lg border border-dashed border-red-200 bg-red-50 p-4">
              <p className="text-sm text-red-800">
                {isAlertMissing
                  ? 'La alerta solicitada no existe o ya no esta disponible.'
                  : 'No se pudo cargar el detalle de la alerta.'}
              </p>
              <Button
                variant="secondary"
                className="h-8"
                onClick={() => void detailQuery.refetch()}
              >
                Reintentar
              </Button>
            </div>
          ) : null}

          {alert ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-gray-500">Estado</span>
                <AlertStatusBadge status={alert.status} />
                <span className="text-xs font-medium text-gray-500">Severidad</span>
                <AlertSeverityBadge severity={alert.severity} />
              </div>

              <dl className="grid gap-4 sm:grid-cols-2">
                <DetailField label="Tipo de alerta">
                  <span title={alert.type ?? undefined}>
                    {alertTypeLabel(alert.type, alert.message, alert.messageCode)}
                  </span>
                </DetailField>
                <DetailField label="Fecha">{formatDate(alert.createdAt)}</DetailField>
                <DetailField label="Conductor">
                  {contextValue(alert.driverName, alert.driverId, 'Conductor')}
                </DetailField>
                <DetailField label="Vehiculo">
                  {contextValue(alert.vehiclePlate, alert.vehicleId, 'Vehiculo')}
                </DetailField>
                <DetailField label="Ruta">
                  {contextValue(alert.routeTitle, alert.routeId, 'Ruta')}
                </DetailField>
                <DetailField label="Orden">
                  {contextValue(alert.orderLabel, alert.orderId, 'Orden')}
                </DetailField>
                <DetailField label="Reconocida">
                  {formatDate(alert.acknowledgedAt)}
                </DetailField>
                <DetailField label="Resuelta">
                  {formatDate(alert.resolvedAt)}
                  {resolvedBy ? <span className="block text-xs text-gray-500">{resolvedBy}</span> : null}
                </DetailField>
              </dl>

              {message ? (
                <DetailField label="Mensaje">{message}</DetailField>
              ) : null}

              {detail?.resolutionNotes ? (
                <DetailField label="Notas de resolución">
                  {detail.resolutionNotes}
                </DetailField>
              ) : null}

              {detail?.reopenedAt ? (
                <DetailField label={`Reabierta el ${formatDate(detail.reopenedAt)}`}>
                  {detail.reopenNotes ?? 'Sin nota registrada.'}
                </DetailField>
              ) : null}

              {degraded.length > 0 ? (
                <ul role="note" className="space-y-1 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  {degraded.map((section) => (
                    <li key={`${section.section}:${section.reason}`}>
                      No se pudo completar «{section.section}»: {section.reason}
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : null}
        </DetailSection>

        {/* EVIDENCIA / IA */}
        <DetailSection
          title="Evidencia / IA"
          description="Estado y resultado del analisis de evidencia"
          actions={
            evidenceId ? (
              <Button
                variant="ghost"
                className="h-8 w-auto px-2 text-xs"
                onClick={() =>
                  navigate(
                    `/evidence-analyses?evidenceId=${encodeURIComponent(evidenceId)}`,
                  )
                }
              >
                <History className="h-4 w-4" />
                Historial
              </Button>
            ) : null
          }
        >
          {alert && !evidenceId ? (
            <p className="rounded-lg border border-dashed border-[#E5E7EB] p-3 text-sm text-gray-500">
              Esta alerta no tiene evidencia asociada en ai-validation.
            </p>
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
                  : 'Esta evidencia aun no tiene un analisis de IA registrado.'
              }
            />
          )}
        </DetailSection>

        {/* INCIDENTE VINCULADO */}
        <DetailSection
          title="Incidente vinculado"
          description="Estado propio del incidente, independiente de la alerta"
        >
          {detailQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-20" />
            </div>
          ) : null}

          {incident ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-gray-500">Estado</span>
                <IncidentStatusBadge status={incident.status as IncidentStatus} />
                {incident.severity ? (
                  <>
                    <span className="text-xs font-medium text-gray-500">Severidad</span>
                    <IncidentSeverityBadge severity={incident.severity as IncidentSeverity} />
                  </>
                ) : null}
              </div>
              <dl className="grid gap-4 sm:grid-cols-2">
                <DetailField label="Tipo de incidente">
                  {incidentTypeLabel(incident.type)}
                </DetailField>
                <DetailField label="Reportado">
                  {formatDate(incident.reportedAt)}
                </DetailField>
                <DetailField label="Resuelto">
                  {formatDate(incident.resolvedAt)}
                </DetailField>
              </dl>
              <Button variant="secondary" className="w-full" onClick={() => goToIncident(incident.incidentId)}>
                <BrainCircuit className="h-4 w-4" />
                Ir al incidente
              </Button>
            </>
          ) : null}

          {!detailQuery.isLoading && !incident && incidentReason ? (
            <div className="space-y-3 rounded-lg border border-dashed border-red-200 bg-red-50 p-4">
              <p className="text-sm text-red-800">
                No se pudo consultar el incidente de esta alerta: {incidentReason}
              </p>
              <Button
                variant="secondary"
                className="h-8"
                onClick={() => void detailQuery.refetch()}
              >
                Reintentar
              </Button>
            </div>
          ) : null}

          {!detailQuery.isLoading && !incident && !incidentReason ? (
            <p className="rounded-lg border border-dashed border-[#E5E7EB] p-3 text-sm text-gray-500">
              Esta alerta todavia no tiene un incidente vinculado.
            </p>
          ) : null}
        </DetailSection>
      </DetailDrawer>

      <ResolveAlertDialog
        open={isResolveOpen}
        isSubmitting={resolveMutation.isPending}
        onClose={() => setIsResolveOpen(false)}
        onSubmit={handleResolve}
      />

      <ReopenAlertDialog
        open={isReopenOpen}
        isSubmitting={reopenMutation.isPending}
        onClose={() => setIsReopenOpen(false)}
        onSubmit={handleReopen}
      />

      <CreateIncidentFromAlertDialog
        open={isCreateIncidentOpen}
        isSubmitting={createIncidentMutation.isPending}
        alreadyLinked={hasIncident}
        linkedIncidentId={linkedIncidentId}
        onClose={() => setIsCreateIncidentOpen(false)}
        onConfirm={handleCreateIncident}
      />
    </>
  );
}
