import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, DataBoundary, Dialog, EmptyState, EntityLink, FormField, Input, Skeleton, useToast } from '@/components/ui';
import { apiErrorCode, apiErrorMessage } from '@/lib/errors';
import { formatDateTime, formatDistance, formatHours } from '@/lib/format';
import { queryView } from '@/lib/queryView';
import { BUSINESS_TIME_ZONE, parseApiDate } from '@/utils/dates';
import { useVehicleHourmeter } from '../hooks/useVehicleHourmeter';
import { maintenancePlanService } from '../services/maintenancePlanService';
import type { MeterReading, MeterReadingPayload, VehicleMaintenancePlan, VehiclePlanBaselinePayload } from '../types';

type DialogProps = { onClose: () => void; onChange: () => void };
type MeterForm = { date: string; km?: number; hours?: number; note: string };

const limaDateTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: BUSINESS_TIME_ZONE, dateStyle: 'short', timeStyle: 'short',
});

const SOURCES: Record<MeterReading['source'], string> = {
  MANUAL: 'Manual',
  SEED: 'Simulada',
  WORK_ORDER_OPEN: 'Inicio de OT',
  WORK_ORDER_CLOSE: 'Cierre de OT',
};

function PlanForm({ title, submitLabel, pending, onClose, onSubmit, children }: {
  title: string;
  submitLabel: string;
  pending: boolean;
  onClose: () => void;
  onSubmit: (form: FormData) => string | void;
  children: ReactNode;
}) {
  const formId = useId();
  const [error, setError] = useState('');
  const close = () => { if (!pending) onClose(); };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pending) setError(onSubmit(new FormData(event.currentTarget)) ?? '');
  };

  return (
    <Dialog open title={title} size="sm" onClose={close}
      footer={<>
        <Button variant="secondary" onClick={close} disabled={pending}>Volver</Button>
        <Button type="submit" form={formId} disabled={pending}>{submitLabel}</Button>
      </>}>
      <form id={formId} className="space-y-4" onSubmit={submit}>
        {children}
        {error ? <p role="alert" className="text-sm text-status-critical-fg">{error}</p> : null}
      </form>
    </Dialog>
  );
}

function MeterFields({ baseline, pending, hasHourmeter, initialDate, initialKm, initialHours }: {
  baseline?: boolean;
  hasHourmeter: boolean;
  pending: boolean;
  initialDate?: string | null;
  initialKm?: number | null;
  initialHours?: number | null;
}) {
  const date = limaDateTime.format(parseApiDate(initialDate) ?? new Date()).replace(' ', 'T');
  return (
    <>
      <FormField label={baseline ? 'Fecha del último mantenimiento' : 'Fecha de lectura'} required help="Hora de Lima.">
        {(field) => <Input {...field} name="date" type="datetime-local" defaultValue={date} required disabled={pending} />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Odómetro (km)">
          {(field) => <Input {...field} name="km" type="number" min={0} step={1}
            defaultValue={initialKm ?? undefined} disabled={pending} />}
        </FormField>
        {hasHourmeter ? <FormField label="Horas de motor">
          {(field) => <Input {...field} name="hours" type="number" min={0} max={99999999.9} step={0.1}
            defaultValue={initialHours ?? undefined} disabled={pending} />}
        </FormField> : null}
      </div>
      <FormField label="Nota" required={baseline}>
        {(field) => <Input {...field} name="note" maxLength={300} required={baseline} disabled={pending} />}
      </FormField>
    </>
  );
}

function readMeterForm(form: FormData): MeterForm | null {
  const date = new Date(String(form.get('date')) + '-05:00');
  if (Number.isNaN(date.getTime())) return null;
  const km = form.get('km');
  const hours = form.get('hours');
  return {
    date: date.toISOString(),
    km: km == null || km === '' ? undefined : Number(km),
    hours: hours == null || hours === '' ? undefined : Number(hours),
    note: String(form.get('note') ?? '').trim(),
  };
}

export function BaselineDialog({ plan, onClose, onChange }: DialogProps & { plan: VehicleMaintenancePlan }) {
  const { toast } = useToast();
  const hasHourmeter = useVehicleHourmeter(plan.vehicleId);
  const baseline = useMutation({
    mutationFn: (payload: VehiclePlanBaselinePayload) => maintenancePlanService.setBaseline(plan.id, payload),
    onSuccess: () => {
      onChange();
      toast({ type: 'success', title: 'Línea base actualizada' });
      onClose();
    },
    onError: (error) => {
      toast({ type: 'error', title: apiErrorMessage(error, 'No se pudo guardar la línea base') });
      if (apiErrorCode(error) === 'STALE_VERSION') {
        onChange();
        onClose();
      }
    },
  });
  return (
    <PlanForm title="Fijar línea base" submitLabel="Guardar línea base" pending={baseline.isPending}
      onClose={onClose} onSubmit={(form) => {
        const values = readMeterForm(form);
        if (!values) return 'Indica la fecha del último mantenimiento.';
        if (!values.note) return 'Escribe una nota para la línea base.';
        baseline.mutate({
          lastDoneAt: values.date, lastDoneOdometerKm: values.km,
          lastDoneEngineHours: hasHourmeter ? values.hours : plan.lastDoneEngineHours ?? undefined,
          note: values.note, expectedVersion: plan.version,
        });
      }}>
      <p className="text-sm text-text">{plan.planName} · <EntityLink kind="vehicle" id={plan.vehicleId} /></p>
      <MeterFields baseline hasHourmeter={hasHourmeter} pending={baseline.isPending} initialDate={plan.lastDoneAt}
        initialKm={plan.lastDoneOdometerKm} initialHours={plan.lastDoneEngineHours} />
    </PlanForm>
  );
}

export function MeterReadingDialog({ vehicleId, onClose, onChange }: DialogProps & { vehicleId: number }) {
  const [action, setAction] = useState<'register' | MeterReading | null>(null);
  const hasHourmeter = useVehicleHourmeter(vehicleId, action === 'register');
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const readingsKey = ['maintenance-readings', vehicleId] as const;
  const readings = useQuery({
    queryKey: readingsKey,
    queryFn: () => maintenancePlanService.meterReadings(vehicleId),
  });

  const afterWrite = (title: string) => {
    void queryClient.invalidateQueries({ queryKey: readingsKey });
    onChange();
    toast({ type: 'success', title });
    setAction(null);
  };
  const register = useMutation({
    mutationFn: (payload: MeterReadingPayload) => maintenancePlanService.registerReading(payload),
    onSuccess: () => afterWrite('Lectura registrada'),
    onError: (error) => toast({ type: 'error', title: apiErrorMessage(error, 'No se pudo registrar la lectura') }),
  });
  const voidReading = useMutation({
    mutationFn: ({ readingId, reason }: { readingId: number; reason: string }) =>
      maintenancePlanService.voidReading(readingId, reason),
    onSuccess: () => afterWrite('Lectura anulada'),
    onError: (error) => toast({ type: 'error', title: apiErrorMessage(error, 'No se pudo anular la lectura') }),
  });

  if (action === 'register') {
    return (
      <PlanForm key="register" title="Registrar lectura" submitLabel="Registrar" pending={register.isPending}
        onClose={() => setAction(null)} onSubmit={(form) => {
          const values = readMeterForm(form);
          if (!values) return 'Indica la fecha de lectura.';
          if (values.km == null && values.hours == null) return 'Indica el odómetro o las horas de motor.';
          register.mutate({
            vehicleId, odometerKm: values.km, engineHours: values.hours, readAt: values.date,
            note: values.note || undefined,
          });
        }}>
        <MeterFields hasHourmeter={hasHourmeter} pending={register.isPending} />
      </PlanForm>
    );
  }

  if (action) {
    return (
      <PlanForm key={action.id} title="Anular lectura" submitLabel="Anular lectura" pending={voidReading.isPending}
        onClose={() => setAction(null)} onSubmit={(form) => {
          const reason = String(form.get('reason') ?? '').trim();
          if (!reason) return 'Escribe el motivo de la anulación.';
          voidReading.mutate({ readingId: action.id, reason });
        }}>
        <p className="text-sm text-text">{formatDateTime(action.readAt)}</p>
        <FormField label="Motivo de la anulación" required>
          {(field) => <Input {...field} name="reason" required maxLength={300} disabled={voidReading.isPending} />}
        </FormField>
      </PlanForm>
    );
  }

  return (
    <Dialog open title="Lecturas del vehículo" onClose={onClose} size="lg"
      footer={<Button onClick={() => setAction('register')}>Registrar lectura</Button>}>
      <div className="space-y-3">
        <EntityLink kind="vehicle" id={vehicleId} />
        <DataBoundary view={queryView(readings)} what="las lecturas"
          skeleton={<Skeleton className="h-24 w-full" />}
          empty={<EmptyState variant="no-data" title="Sin lecturas registradas" />}
          onRetry={() => void readings.refetch()}>
          {(rows) => <ol className="space-y-2">
            {rows.map((reading) => (
              <li key={reading.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-surface-muted p-3 text-sm">
                <div className="space-y-1">
                  <p className="font-medium text-text">{[
                    reading.odometerKm == null ? null : formatDistance(reading.odometerKm),
                    reading.engineHours == null ? null : formatHours(reading.engineHours),
                  ].filter(Boolean).join(' · ')}</p>
                  <p className="text-text-muted">{formatDateTime(reading.readAt)} · {SOURCES[reading.source]}</p>
                  {reading.voidedAt ? <p className="text-status-warning-fg">Anulada · {reading.voidReason}</p> : null}
                  {reading.note ? <p className="text-text-muted">{reading.note}</p> : null}
                </div>
                {reading.source === 'MANUAL' && !reading.voidedAt && !reading.maintenanceOrderId ? (
                  <Button variant="ghost" onClick={() => setAction(reading)}>Anular</Button>
                ) : null}
              </li>
            ))}
          </ol>}
        </DataBoundary>
      </div>
    </Dialog>
  );
}
