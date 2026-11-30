import type { MaintenanceRule } from '../types/index.ts';
import { maintenanceRuleSchema } from '../validations/maintenanceSchema.ts';

/** Lo que el formulario guarda mientras se edita: texto tal cual lo escribe el gestor. */
export type RuleDraft = { name: string; thresholdKm: string; thresholdDays: string };

export type ParsedRules = { ok: true; rules: MaintenanceRule[] } | { ok: false; errors: string[] };

export function emptyRuleDraft(): RuleDraft {
  return { name: '', thresholdKm: '', thresholdDays: '' };
}

export function toRuleDraft(rule: MaintenanceRule): RuleDraft {
  return {
    name: rule.name ?? '',
    thresholdKm: rule.thresholdKm === null || rule.thresholdKm === undefined ? '' : String(rule.thresholdKm),
    thresholdDays: rule.thresholdDays === null || rule.thresholdDays === undefined ? '' : String(rule.thresholdDays),
  };
}

// Vacio = null (sin umbral). No se usa Number('') porque da 0 y el backend lo guardaria como umbral real.
function toThreshold(value: string): number | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : Number(trimmed);
}

function isBlank(draft: RuleDraft): boolean {
  return !draft.name.trim() && !draft.thresholdKm.trim() && !draft.thresholdDays.trim();
}

export function parseRuleDrafts(drafts: RuleDraft[]): ParsedRules {
  const rules: MaintenanceRule[] = [];
  const errors: string[] = [];

  drafts.forEach((draft, index) => {
    if (isBlank(draft)) return;
    const parsed = maintenanceRuleSchema.safeParse({
      name: draft.name,
      thresholdKm: toThreshold(draft.thresholdKm),
      thresholdDays: toThreshold(draft.thresholdDays),
    });
    if (parsed.success) {
      rules.push(parsed.data);
    } else {
      const messages = [...new Set(parsed.error.issues.map((issue) => issue.message))];
      errors.push(`Regla ${index + 1}: ${messages.join('. ')}.`);
    }
  });

  if (errors.length) return { ok: false, errors };
  if (!rules.length) return { ok: false, errors: ['Agrega al menos una regla con nombre y un umbral.'] };
  return { ok: true, rules };
}

/** Id de vehiculo escrito a mano: vacio o no positivo es "sin vehiculo" (null), no el vehiculo 0. */
export function parseVehicleId(value: string): number | null {
  const id = Number(value.trim());
  return value.trim() !== '' && Number.isInteger(id) && id > 0 ? id : null;
}
