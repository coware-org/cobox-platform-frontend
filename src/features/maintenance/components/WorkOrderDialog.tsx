import { useQuery } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { Button, Dialog, EntitySelect, FormField, Input, Select } from '@/components/ui';
import { useResetWhen } from '@/hooks';
import { statusSpec } from '@/lib/domain/statuses';
import { formatDateTime, formatNumber } from '@/lib/format';
import { REASON_LABELS, WORK_ORDER_PRIORITIES, WORK_ORDER_TYPES } from '../model/workOrders';
import {
  parseCancelOrder,
  parseCompleteOrder,
  parseCreateOrder,
  parseReceiveParts,
  parseRegisterCost,
  parseRegisterJob,
  parseRequestParts,
  parseScheduleOrder,
  parseStartOrder,
  type OrderForm,
  type ParsedPayload,
} from '../services/orderDialogPayloads';
import type {
  CancelMaintenanceOrderPayload,
  CompleteMaintenanceOrderPayload,
  CreateMaintenanceOrderPayload,
  MaintenanceOrder,
  ReceivePartsPayload,
  RegisterCostPayload,
  RegisterJobPayload,
  RequestPartsPayload,
  ScheduleMaintenanceOrderPayload,
  StartMaintenanceOrderPayload,
} from '../types';
import { maintenanceCatalogService } from '../services/maintenanceCatalogService';
import { maintenancePlanService } from '../services/maintenancePlanService';
import type { WorkOrderAction } from './WorkOrderDrawer';

export type WorkOrderDialogType = 'create-order' | WorkOrderAction;

export type WorkOrderDialogProps = {
  type: WorkOrderDialogType | null;
  order: MaintenanceOrder | null;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (payload: CreateMaintenanceOrderPayload) => void;
  onSchedule: (payload: ScheduleMaintenanceOrderPayload) => void;
  onStart: (payload: StartMaintenanceOrderPayload) => void;
  onCloseCosts: () => void;
  onComplete: (payload: CompleteMaintenanceOrderPayload) => void;
  onCancel: (payload: CancelMaintenanceOrderPayload) => void;
  onJob: (payload: RegisterJobPayload) => void;
  onParts: (payload: RequestPartsPayload) => void;
  onReceiveParts: (payload: ReceivePartsPayload) => void;
  onCost: (payload: RegisterCostPayload) => void;
};

const TITLES: Record<WorkOrderDialogType, string> = {
  'create-order': 'Crear orden de trabajo (OT)',
  schedule: 'Programar OT',
  start: 'Iniciar mantenimiento',
  close: 'Cerrar costos',
  complete: 'Completar OT',
  cancel: 'Cancelar OT',
  job: 'Registrar trabajo',
  parts: 'Solicitar repuesto',
  'receive-parts': 'Recibir repuesto',
  cost: 'Registrar costo',
};

const SUBMIT_LABELS: Record<WorkOrderDialogType, string> = {
  'create-order': 'Crear OT',
  schedule: 'Programar',
  start: 'Iniciar mantenimiento',
  close: 'Cerrar costos',
  complete: 'Completar OT',
  cancel: 'Cancelar OT',
  job: 'Registrar trabajo',
  parts: 'Solicitar repuesto',
  'receive-parts': 'Recibir repuesto',
  cost: 'Registrar costo',
};

/** Los mismos valores por defecto que antes: los selects los muestran aunque no se toquen. */
const DEFAULTS: OrderForm = { maintenanceType: 'PREVENTIVE', priority: 'MEDIUM', reason: 'SCHEDULED', completed: 'false', currency: 'PEN' };

const options = (domain: 'maintenance.type' | 'maintenance.priority', values: readonly string[]) =>
  values.map((value) => ({ value, label: statusSpec(domain, value).label }));

const TYPE_OPTIONS = options('maintenance.type', WORK_ORDER_TYPES);
const PRIORITY_OPTIONS = options('maintenance.priority', WORK_ORDER_PRIORITIES);
const REASON_OPTIONS = Object.entries(REASON_LABELS).map(([value, label]) => ({ value, label }));
const CANCEL_OPTIONS = [
  { value: 'NOT_NEEDED', label: 'Ya no es necesario' },
  { value: 'DUPLICATE', label: 'Orden duplicada' },
  { value: 'RESCHEDULED', label: 'Reprogramación' },
  { value: 'EXTERNAL_WORKSHOP', label: 'Taller externo' },
  { value: 'VEHICLE_RETIRED', label: 'Vehículo retirado' },
  { value: 'OTHER', label: 'Otro motivo' },
];

const JOB_OPTIONS = [
  { value: 'false', label: 'Pendiente' },
  { value: 'true', label: 'Hecho' },
];

export function WorkOrderDialog({
  type,
  order,
  isSubmitting,
  onClose,
  onCreate,
  onSchedule,
  onStart,
  onCloseCosts,
  onComplete,
  onCancel,
  onJob,
  onParts,
  onReceiveParts,
  onCost,
}: WorkOrderDialogProps) {
  const formId = useId();
  const [form, setForm] = useState<OrderForm>(DEFAULTS);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string[]>([]);

  useResetWhen(Boolean(type), [type], () => {
    setForm(DEFAULTS);
    setErrors({});
    setGeneral([]);
  });

  const vehicleId = order?.vehicleId ?? 0;
  const needsMeter = type === 'start' || type === 'complete';
  const readings = useQuery({
    queryKey: ['maintenance-readings', vehicleId],
    queryFn: () => maintenancePlanService.meterReadings(vehicleId),
    enabled: vehicleId > 0 && type === 'start',
  });
  const models = useQuery({
    queryKey: ['maintenance-catalog', 'models'],
    queryFn: maintenanceCatalogService.vehicleModels,
    enabled: vehicleId > 0 && needsMeter,
  });
  const engineSource = models.data?.find((model) => model.vehicleIds.includes(vehicleId))?.engineHoursSource;
  const hasHourmeter = engineSource === 'DASH_HOURMETER';
  const validReadings = readings.data?.filter((reading) => !reading.voidedAt);
  const latestKm = validReadings?.find((reading) => reading.odometerKm != null);
  const latestHours = validReadings?.find((reading) => reading.engineHours != null);
  const startKm = latestKm?.odometerKm ?? order?.openingOdometer;
  const defaults: OrderForm = {
    openingOdometer: startKm == null ? undefined : String(startKm),
    openingEngineHours: latestHours?.engineHours == null ? undefined : String(latestHours.engineHours),
  };
  const blockers = type === 'complete' ? order?.closeBlockers ?? [] : [];

  if (!type) return null;

  const value = (key: string) => form[key] ?? defaults[key] ?? '';
  const set = (key: string, next: string | null) => {
    setForm((current) => ({ ...current, [key]: next ?? '' }));
    setErrors((current) => {
      if (!(key in current)) return current;
      const rest = { ...current };
      delete rest[key];
      return rest;
    });
  };

  // Valida con los esquemas Zod antes de enviar: un campo vacío se reporta bajo su control y no
  // viaja como 0.
  const send = <T,>(parsed: ParsedPayload<T>, action: (payload: T) => void, shown: string[]) => {
    if (parsed.ok) {
      setErrors({});
      setGeneral([]);
      action(parsed.payload);
      return;
    }
    setErrors(parsed.fields);
    setGeneral(Object.entries(parsed.fields).filter(([key]) => !shown.includes(key)).map(([, message]) => message));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting || (type === 'start' && readings.isFetching)) return;
    if (type === 'create-order') {
      send(parseCreateOrder(form), onCreate, ['vehicleId', 'maintenanceType', 'priority', 'reason', 'plannedStart', 'plannedEnd', 'technicianId']);
    }
    if (type === 'schedule') send(parseScheduleOrder(form), onSchedule, ['plannedStart', 'plannedEnd']);
    if (type === 'start') send(parseStartOrder({
      openingOdometer: value('openingOdometer'),
      openingEngineHours: hasHourmeter ? value('openingEngineHours') : undefined,
    }), onStart, ['openingOdometer', 'openingEngineHours']);
    if (type === 'close') onCloseCosts();
    if (type === 'complete' && !blockers.length) send(parseCompleteOrder({
      ...form, closingEngineHours: hasHourmeter ? form.closingEngineHours : undefined,
    }), onComplete, ['closingOdometer', 'closingEngineHours']);
    if (type === 'cancel') send(parseCancelOrder(form), onCancel, ['reasonCode', 'reason']);
    if (type === 'job') send(parseRegisterJob(form), onJob, ['description', 'completed']);
    if (type === 'parts') send(parseRequestParts(form), onParts, ['partName', 'quantity']);
    if (type === 'receive-parts') send(parseReceiveParts(form), onReceiveParts, ['partsRequestId']);
    if (type === 'cost') send(parseRegisterCost(form), onCost, ['amount', 'currency']);
  };

  const number = (key: string, label: string, opts: { help?: string; required?: boolean; step?: string } = {}) => (
    <FormField label={label} help={opts.help} required={opts.required ?? true} error={errors[key]}>
      {(field) => (
        <Input
          {...field}
          type="number"
          inputMode="numeric"
          min={0}
          step={opts.step ?? '1'}
          value={value(key)}
          onChange={(event) => set(key, event.target.value)}
          disabled={isSubmitting}
        />
      )}
    </FormField>
  );

  const textField = (key: string, label: string, opts: { help?: string; maxLength?: number } = {}) => (
    <FormField label={label} help={opts.help} required error={errors[key]} className="sm:col-span-2">
      {(field) => (
        <Input
          {...field}
          value={value(key)}
          maxLength={opts.maxLength}
          onChange={(event) => set(key, event.target.value)}
          disabled={isSubmitting}
        />
      )}
    </FormField>
  );

  const select = (key: string, label: string, choices: { value: string; label: string }[], opts: { placeholder?: string; className?: string } = {}) => (
    <FormField label={label} required error={errors[key]} className={opts.className}>
      {(field) => (
        <Select {...field} value={value(key)} onChange={(event) => set(key, event.target.value)} className="w-full" disabled={isSubmitting}>
          {opts.placeholder ? <option value="">{opts.placeholder}</option> : null}
          {choices.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </Select>
      )}
    </FormField>
  );

  const dates = (['plannedStart', 'plannedEnd'] as const).map((key) => (
    <FormField key={key} label={key === 'plannedStart' ? 'Inicio previsto' : 'Fin previsto'}
      help="Hora de Lima." required={type === 'schedule'} error={errors[key]}>
      {(field) => <Input {...field} type="datetime-local" value={value(key)} disabled={isSubmitting}
        onChange={(event) => set(key, event.target.value)} />}
    </FormField>
  ));

  const requestedParts = (order?.partsRequests ?? []).filter((part) => part.status === 'REQUESTED');

  return (
    <Dialog
      open
      title={TITLES[type]}
      description={type !== 'create-order' && order ? `OT ${order.id}` : undefined}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Volver
          </Button>
          <Button type="submit" form={formId} disabled={isSubmitting || blockers.length > 0 || (type === 'start' && readings.isFetching)}>
            {isSubmitting ? 'Guardando…' : SUBMIT_LABELS[type]}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        {type === 'create-order' ? (
          <>
            <FormField label="Vehículo" required help="Busca por placa." error={errors.vehicleId}>
              {(field) => (
                <EntitySelect {...field} kind="vehicle" value={form.vehicleId || null} onChange={(next) => set('vehicleId', next)} disabled={isSubmitting} />
              )}
            </FormField>
            {select('maintenanceType', 'Tipo', TYPE_OPTIONS)}
            {select('priority', 'Prioridad', PRIORITY_OPTIONS)}
            {select('reason', 'Motivo', REASON_OPTIONS)}
            {dates}
            <FormField label="Técnico" help="Opcional. Busca por nombre o correo." error={errors.technicianId} className="sm:col-span-2">
              {(field) => (
                <EntitySelect {...field} kind="user" value={form.technicianId || null} onChange={(next) => set('technicianId', next)} disabled={isSubmitting} />
              )}
            </FormField>
          </>
        ) : null}
        {type === 'schedule' ? dates : null}
        {type === 'start' ? <>
          {number('openingOdometer', 'Odómetro inicial (km)', {
            help: latestKm ? 'Última lectura: ' + formatDateTime(latestKm.readAt)
              : readings.isFetching ? 'Consultando la última lectura…'
              : readings.isError ? 'No se pudo consultar la última lectura.' : undefined,
          })}
          {hasHourmeter ? number('openingEngineHours', 'Horas de motor', { required: false, step: '0.1' }) : null}
        </> : null}
        {type === 'close' ? <p className="text-sm text-text sm:col-span-2">Confirma que los costos registrados están listos para cerrar la OT.</p> : null}
        {blockers.length > 0 ? (
          <ul aria-live="polite" className="list-disc space-y-1 pl-5 text-sm text-text sm:col-span-2">
            {blockers.map((blocker) => <li key={blocker.code}>{blocker.message}</li>)}
          </ul>
        ) : null}
        {type === 'complete'
          ? number('closingOdometer', 'Odómetro final (km)', {
              help: order?.openingOdometer != null ? `No puede ser menor que el inicial: ${formatNumber(order.openingOdometer)} km.` : undefined,
            })
          : null}
        {type === 'complete' && hasHourmeter
          ? number('closingEngineHours', 'Horas de motor', { required: false, step: '0.1' }) : null}
        {type === 'cancel' ? <>
          {select('reasonCode', 'Motivo de la cancelación', CANCEL_OPTIONS, { placeholder: 'Elige un motivo' })}
          <FormField label="Nota" required={value('reasonCode') === 'OTHER'} error={errors.reason}>
            {(field) => <Input {...field} value={value('reason')} maxLength={500} disabled={isSubmitting}
              onChange={(event) => set('reason', event.target.value)} />}
          </FormField>
        </> : null}
        {type === 'job' ? (
          <>
            {textField('description', 'Descripción del trabajo', { maxLength: 2000 })}
            {select('completed', 'Estado del trabajo', JOB_OPTIONS, { className: 'sm:col-span-2' })}
          </>
        ) : null}
        {type === 'parts' ? (
          <>
            {textField('partName', 'Repuesto', { maxLength: 255 })}
            {number('quantity', 'Cantidad')}
          </>
        ) : null}
        {type === 'receive-parts'
          ? select(
              'partsRequestId',
              'Solicitud',
              requestedParts.map((part) => ({ value: String(part.id), label: `${part.partName} × ${formatNumber(part.quantity)}` })),
              { placeholder: 'Elige la solicitud', className: 'sm:col-span-2' },
            )
          : null}
        {type === 'cost' ? (
          <>
            {number('amount', 'Monto', { step: '0.01' })}
            <FormField label="Moneda" required help="Código ISO, por ejemplo PEN." error={errors.currency}>
              {(field) => (
                <Input {...field} value={value('currency')} maxLength={10} onChange={(event) => set('currency', event.target.value)} disabled={isSubmitting} />
              )}
            </FormField>
          </>
        ) : null}
        {general.length ? (
          <ul role="alert" className="space-y-1 text-sm font-medium text-status-critical-fg sm:col-span-2">
            {general.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        ) : null}
      </form>
    </Dialog>
  );
}
