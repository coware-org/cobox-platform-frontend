import { useState } from 'react';
import { isAxiosError } from 'axios';
import { Link } from 'react-router-dom';
import { Clock, History, User } from 'lucide-react';
import {
  Button,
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
import { useEvidenceAnalysisDetail } from '@/features/evidence-analyses/hooks';
import { incidentTypeLabel, TERMS } from '@/lib/domain/glossary';
import { statusSpec } from '@/lib/domain/statuses';
import { formatDateTime, formatRelative } from '@/lib/format';
import { apiErrorMessage } from '@/utils/apiError';
import { useAssignResponsible, useIncidentDetail, useUpdateIncidentStatus } from '../hooks';
import type { AssignResponsiblePayload, Incident, UpdateIncidentStatusPayload } from '../types';
import { AssignResponsibleDialog } from './AssignResponsibleDialog';
import { UpdateIncidentStatusDialog } from './UpdateIncidentStatusDialog';

type IncidentDetailDrawerProps = {
  incidentId: string;
  /** Fila del listado: se pinta de inmediato y, tras cambiar el estado, ya viene actualizada. */
  fallbackIncident?: Incident | null;
  onClose: () => void;
};

/** Secciones que el BFF puede no componer; sus datos salen "—" con el motivo. */
const SECTION_LABELS: Record<string, string> = {
  context: 'Conductor, vehículo, ruta y orden',
  fleet: 'Vehículo y ruta',
  driver: 'Conductor',
  vehicle: 'Vehículo',
  route: 'Ruta',
  order: 'Orden',
  orders: 'Órdenes',
};

const TEXT_LINK =
  'inline-flex items-center gap-1 rounded text-sm font-medium text-brand underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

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
 * Detalle de un incidente en el panel lateral único (ux-foundations R8.2). El título es el tipo
 * de incidente, nunca su UUID, que queda en "Detalles técnicos". El contexto operativo sale del
 * BFF; la alerta y la evidencia vinculadas se enlazan cuando el incidente las trae (U12).
 */
export function IncidentDetailDrawer({ incidentId, fallbackIncident, onClose }: IncidentDetailDrawerProps) {
  const [dialog, setDialog] = useState<'status' | 'assign' | null>(null);
  const closeDialog = () => setDialog(null);
  const { toast } = useToast();

  // El listado viene de incident-service; el detalle, con su contexto, del BFF.
  const detailQuery = useIncidentDetail(incidentId);
  const detail = detailQuery.data ?? null;
  const incident: Incident | null = fallbackIncident ?? detail?.incident ?? null;
  const context = detail?.context ?? null;
  const degraded = detail?.degradedSections ?? [];
  const resolvedAt = incident?.resolvedAt ?? detail?.incident.resolvedAt ?? null;
  const alertId = incident?.sourceAlertId ?? null;
  const evidenceId = incident?.sourceClientEvidenceId ?? null;
  const analysisQuery = useEvidenceAnalysisDetail(evidenceId);

  const updateStatusMutation = useUpdateIncidentStatus();
  const assignMutation = useAssignResponsible();
  const isMutating = updateStatusMutation.isPending || assignMutation.isPending;
  const isMissing = isAxiosError(detailQuery.error) && detailQuery.error.response?.status === 404;

  const handleStatus = (payload: UpdateIncidentStatusPayload) => {
    updateStatusMutation.mutate(
      { incidentId, payload },
      {
        onSuccess: () => {
          closeDialog();
          toast({ title: `Estado actualizado: ${statusSpec('incident.status', payload.status).label}`, type: 'success' });
        },
        onError: (error: unknown) => {
          toast({ title: apiErrorMessage(error, 'No se pudo cambiar el estado del incidente'), type: 'error' });
        },
      },
    );
  };

  const handleAssign = (payload: AssignResponsiblePayload) => {
    assignMutation.mutate(
      { incidentId, payload },
      {
        onSuccess: () => {
          closeDialog();
          toast({ title: 'Responsable asignado', type: 'success' });
        },
        onError: (error: unknown) => {
          toast({ title: apiErrorMessage(error, 'No se pudo asignar el responsable'), type: 'error' });
        },
      },
    );
  };

  const reported = incident ? formatRelative(incident.reportedAt) : null;

  return (
    <>
      <Drawer
        open
        title={incident ? incidentTypeLabel(incident.type) : TERMS.incident.one}
        onClose={onClose}
        subtitle={
          incident ? (
            <span className="flex flex-wrap items-center gap-2">
              <StatusBadge domain="incident.status" value={incident.status} size="sm" />
              <StatusBadge domain="incident.severity" value={incident.severity} size="sm" />
              <span>Reportado el {formatDateTime(incident.reportedAt)}</span>
            </span>
          ) : null
        }
        footer={
          incident ? (
            <div className="space-y-2">
              <p className="text-xs text-text-muted">
                El estado del incidente es propio: no cambia el de la alerta ni el del análisis.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  className="flex-auto whitespace-nowrap"
                  disabled={isMutating}
                  onClick={() => setDialog('status')}
                >
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  Cambiar estado
                </Button>
                <Button
                  variant="secondary"
                  className="flex-auto whitespace-nowrap"
                  disabled={isMutating}
                  onClick={() => setDialog('assign')}
                >
                  <User className="h-4 w-4" aria-hidden="true" />
                  Asignar responsable
                </Button>
              </div>
            </div>
          ) : null
        }
      >
        <DrawerSection title="Incidente">
          {detailQuery.isLoading && !incident ? <SkeletonLines /> : null}

          {detailQuery.isError && !incident ? (
            <EmptyState
              variant="unavailable"
              compact
              title={isMissing ? 'Incidente no encontrado' : 'No disponible'}
              reason={
                isMissing
                  ? 'El incidente no existe o ya no está disponible.'
                  : apiErrorMessage(detailQuery.error, 'No se pudo cargar el detalle del incidente.')
              }
              action={{ onClick: () => void detailQuery.refetch() }}
            />
          ) : null}

          {incident ? (
            <>
              <DetailList
                columns={2}
                items={[
                  { label: 'Tipo de incidente', value: incidentTypeLabel(incident.type) },
                  {
                    label: 'Reportado',
                    value: (
                      <>
                        {formatDateTime(incident.reportedAt)}
                        {reported?.title ? <span className="block text-xs text-text-muted">{reported.text}</span> : null}
                      </>
                    ),
                  },
                  {
                    label: TERMS.responsible.one,
                    value: incident.responsibleUserId ? (
                      <EntityName kind="user" id={incident.responsibleUserId} showSecondary />
                    ) : (
                      <span className="text-text-muted">{TERMS.responsible.none}</span>
                    ),
                  },
                  { label: 'Origen', value: statusSpec('incident.source', incident.sourceType).label },
                  { label: 'Resuelto', value: formatDateTime(resolvedAt), hidden: !resolvedAt },
                ]}
              />
              <DetailList items={[{ label: 'Descripción', value: incident.description, hidden: !incident.description }]} />
            </>
          ) : null}
        </DrawerSection>

        <DrawerSection title="Contexto operativo" description="El mismo de la alerta y del análisis de la evidencia">
          {detailQuery.isLoading ? <SkeletonLines /> : null}
          {detailQuery.isError && incident ? (
            <EmptyState
              variant="unavailable"
              compact
              reason={apiErrorMessage(detailQuery.error, 'No se pudo cargar el contexto del incidente.')}
              action={{ onClick: () => void detailQuery.refetch() }}
            />
          ) : null}
          {context ? (
            <DetailList
              columns={2}
              items={[
                { label: TERMS.driver.one, value: <EntityLink kind="driver" id={context.driverId} label={context.driverName} /> },
                { label: TERMS.vehicle.one, value: <EntityLink kind="vehicle" id={context.vehicleId} label={context.vehiclePlate} /> },
                { label: TERMS.route.one, value: <EntityLink kind="route" id={context.routeId} label={context.routeTitle} /> },
                { label: TERMS.order.one, value: <EntityLink kind="order" id={context.orderId} label={context.orderLabel} /> },
              ]}
            />
          ) : null}
          <DegradedNotice sections={degraded} labels={SECTION_LABELS} title="Parte del detalle no está disponible" />
        </DrawerSection>

        <DrawerSection title="Alerta y evidencia">
          {alertId || evidenceId ? (
            <DetailList
              columns={2}
              items={[
                { label: 'Alerta de origen', value: <EntityLink kind="alert" id={alertId} />, hidden: !alertId },
                { label: 'Evidencia de origen', value: <EntityLink kind="evidence" id={evidenceId} />, hidden: !evidenceId },
              ]}
            />
          ) : incident ? (
            <EmptyState
              variant="no-data"
              compact
              title="Incidente sin alerta ni evidencia vinculadas"
              description={
                incident.sourceType === 'DRIVER'
                  ? 'Si la IA vinculó una alerta a este reporte del conductor, la verás en esa alerta, en Alertas IA.'
                  : undefined
              }
            />
          ) : null}
        </DrawerSection>

        {evidenceId ? (
          <DrawerSection
            title="Análisis de la evidencia"
            actions={
              <Link to={`/evidence-analyses?evidenceId=${encodeURIComponent(evidenceId)}`} className={TEXT_LINK}>
                <History className="h-4 w-4" aria-hidden="true" />
                Ver en Evidencias
              </Link>
            }
          >
            <EvidenceAnalysisDetail
              evidenceId={evidenceId}
              analysis={analysisQuery.data}
              isLoading={analysisQuery.isLoading}
              error={analysisQuery.error}
              onRetry={() => void analysisQuery.refetch()}
              emptyMessage="La evidencia de origen no tiene un análisis de IA registrado."
              context="incident"
            />
          </DrawerSection>
        ) : null}

        <details className="rounded-lg border border-border p-3">
          <summary className="cursor-pointer text-xs font-medium text-text-muted">Detalles técnicos</summary>
          <DetailList
            className="mt-3"
            items={[
              { label: 'Identificador del incidente', value: <span className="font-mono text-xs break-all">{incidentId}</span> },
              {
                label: 'Identificador de la alerta',
                value: <span className="font-mono text-xs break-all">{alertId}</span>,
                hidden: !alertId,
              },
              {
                label: 'Identificador de la evidencia',
                value: <span className="font-mono text-xs break-all">{evidenceId}</span>,
                hidden: !evidenceId,
              },
            ]}
          />
        </details>
      </Drawer>

      {incident ? (
        <>
          <UpdateIncidentStatusDialog
            open={dialog === 'status'}
            isSubmitting={updateStatusMutation.isPending}
            currentStatus={incident.status}
            onClose={closeDialog}
            onSubmit={handleStatus}
          />
          <AssignResponsibleDialog
            open={dialog === 'assign'}
            isSubmitting={assignMutation.isPending}
            currentResponsibleId={incident.responsibleUserId}
            onClose={closeDialog}
            onSubmit={handleAssign}
          />
        </>
      ) : null}
    </>
  );
}
