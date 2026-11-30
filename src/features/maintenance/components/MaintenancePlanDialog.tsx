import { useId, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Button, Dialog, EntitySelect, FormField, Input } from '@/components/ui';
import { useResetWhen } from '@/hooks';
import { emptyRuleDraft, parseRuleDrafts, parseVehicleId, toRuleDraft, type RuleDraft } from '../services/ruleDrafts';
import type { CreateMaintenanceSchedulePayload, MaintenanceSchedule, UpdateMaintenanceRulesPayload } from '../types';

export type MaintenancePlanDialogType = 'create-plan' | 'rules';

export type MaintenancePlanDialogProps = {
  type: MaintenancePlanDialogType | null;
  plan: MaintenanceSchedule | null | undefined;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (payload: CreateMaintenanceSchedulePayload) => void;
  onRules: (payload: UpdateMaintenanceRulesPayload) => void;
};

const rulesOf = (type: MaintenancePlanDialogType | null, plan: MaintenanceSchedule | null | undefined) =>
  type === 'rules' && plan?.rules?.length ? plan.rules.map(toRuleDraft) : [emptyRuleDraft()];

/**
 * Crear un plan de mantenimiento o cambiar sus reglas (ux-foundations R8.4, R11.4). El vehículo se
 * elige por su placa (U13). Un umbral vacío es "no aplica", nunca 0; el plan vence con el primero
 * que se cumpla. Las reglas y el payload son los de siempre: los planes verificados son del paso 5.
 */
export function MaintenancePlanDialog({ type, plan, isSubmitting, onClose, onCreate, onRules }: MaintenancePlanDialogProps) {
  const formId = useId();
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [vehicleError, setVehicleError] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [rules, setRules] = useState<RuleDraft[]>(() => rulesOf(type, plan));

  useResetWhen(Boolean(type), [plan, type], () => {
    setErrors([]);
    setVehicleError(null);
    if (type === 'create-plan') setVehicleId(null);
    setRules(rulesOf(type, plan));
  });

  if (!type) return null;

  const updateRule = (index: number, field: keyof RuleDraft, value: string) => {
    setRules((current) => current.map((rule, ruleIndex) => (ruleIndex === index ? { ...rule, [field]: value } : rule)));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseRuleDrafts(rules);
    const parsedVehicleId = type === 'create-plan' ? parseVehicleId(vehicleId ?? '') : null;
    const missingVehicle = type === 'create-plan' && parsedVehicleId === null;
    setVehicleError(missingVehicle ? 'Elige el vehículo de la lista.' : null);
    setErrors(parsed.ok ? [] : parsed.errors);
    if (!parsed.ok || missingVehicle) return;
    const payload = { rules: parsed.rules };
    if (type === 'create-plan' && parsedVehicleId !== null) onCreate({ vehicleId: parsedVehicleId, ...payload });
    if (type === 'rules') onRules(payload);
  };

  return (
    <Dialog
      open
      title={type === 'create-plan' ? 'Crear plan de mantenimiento' : 'Cambiar las reglas del plan'}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Volver
          </Button>
          <Button type="submit" form={formId} disabled={isSubmitting}>
            {isSubmitting ? 'Guardando…' : type === 'create-plan' ? 'Crear plan' : 'Guardar reglas'}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit} className="space-y-4">
        {type === 'create-plan' ? (
          <FormField label="Vehículo" required help="Busca por placa." error={vehicleError ?? undefined}>
            {(field) => (
              <EntitySelect
                {...field}
                kind="vehicle"
                value={vehicleId}
                onChange={(next) => {
                  setVehicleId(next);
                  setVehicleError(null);
                }}
                disabled={isSubmitting}
              />
            )}
          </FormField>
        ) : null}
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-text">Reglas</legend>
          <p className="text-xs text-text-muted">Cada regla necesita al menos un umbral; vence con el que ocurra primero.</p>
          {rules.map((rule, index) => (
            <div key={index} className="grid gap-3 rounded-lg border border-border p-3 md:grid-cols-3">
              <FormField label={`Nombre de la regla ${index + 1}`}>
                {(field) => (
                  <Input {...field} value={rule.name} onChange={(event) => updateRule(index, 'name', event.target.value)} placeholder="Cambio de aceite" disabled={isSubmitting} />
                )}
              </FormField>
              <FormField label="Cada cuántos km">
                {(field) => (
                  <Input
                    {...field}
                    value={rule.thresholdKm}
                    onChange={(event) => updateRule(index, 'thresholdKm', event.target.value)}
                    placeholder="Opcional"
                    type="number"
                    min={1}
                    step={1}
                    disabled={isSubmitting}
                  />
                )}
              </FormField>
              <FormField label="Cada cuántos días">
                {(field) => (
                  <Input
                    {...field}
                    value={rule.thresholdDays}
                    onChange={(event) => updateRule(index, 'thresholdDays', event.target.value)}
                    placeholder="Opcional"
                    type="number"
                    min={1}
                    step={1}
                    disabled={isSubmitting}
                  />
                )}
              </FormField>
            </div>
          ))}
        </fieldset>
        {errors.length ? (
          <ul role="alert" className="space-y-1 text-sm font-medium text-status-critical-fg">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        ) : null}
        <Button type="button" variant="secondary" onClick={() => setRules((current) => [...current, emptyRuleDraft()])} disabled={isSubmitting}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Agregar regla
        </Button>
      </form>
    </Dialog>
  );
}
