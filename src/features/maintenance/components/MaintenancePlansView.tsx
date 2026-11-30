import { useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { Info, Plus, Search } from 'lucide-react';
import { ApiErrorState, Button, DataBoundary, DetailList, EmptyState, EntityLink, FormField, Input, StatusBadge } from '@/components/ui';
import { TERMS } from '@/lib/domain/glossary';
import { formatDateTime } from '@/lib/format';
import type { QueryView } from '@/lib/queryView';
import { formatRuleThresholds } from '../model/workOrders';
import type { MaintenanceSchedule } from '../types';

type MaintenancePlansViewProps = {
  /** El plan pedido por la URL (`?planId=`), o null si no se ha consultado ninguno. */
  planId: number | null;
  view: QueryView<MaintenanceSchedule>;
  busy: boolean;
  onSearch: (planId: number) => void;
  onCreate: () => void;
  onActivate: () => void;
  onDeactivate: () => void;
  onEvaluate: () => void;
  onEditRules: () => void;
  onRetry: () => void;
};

/**
 * Planes de mantenimiento (antes "Programaciones", glosario de `05` §5.1). maintenance-service no
 * lista los planes, así que se consultan por su número; el plan consultado vive en la URL. Las
 * acciones son las de siempre: los planes verificados y su evaluación real llegan con el paso 5.
 */
export function MaintenancePlansView({
  planId,
  view,
  busy,
  onSearch,
  onCreate,
  onActivate,
  onDeactivate,
  onEvaluate,
  onEditRules,
  onRetry,
}: MaintenancePlansViewProps) {
  const [draft, setDraft] = useState(planId ? String(planId) : '');
  const [draftError, setDraftError] = useState<string | null>(null);
  const [syncedId, setSyncedId] = useState(planId);
  if (planId !== syncedId) {
    setSyncedId(planId);
    setDraft(planId ? String(planId) : '');
    setDraftError(null);
  }
  const missing = view.status === 'error' && !view.data && isAxiosError(view.error) && view.error.response?.status === 404;

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    const parsed = Number(draft.trim());
    if (!Number.isSafeInteger(parsed) || parsed <= 0) {
      setDraftError('Escribe un número de plan válido.');
      return;
    }
    setDraftError(null);
    onSearch(parsed);
  };

  return (
    <section aria-labelledby="plans-title" className="flex min-w-0 flex-col gap-4">
      <h2 id="plans-title" className="sr-only">
        {TERMS.maintenancePlan.many}
      </h2>
      <p className="flex items-start gap-2 rounded-lg border border-status-info-border bg-status-info-bg p-4 text-sm text-status-info-fg">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Todavía no se pueden listar los planes: consulta uno por su número o crea uno nuevo.</span>
      </p>
      <form noValidate onSubmit={handleSearch} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 md:flex-row md:items-end">
        <FormField label="Número del plan" error={draftError ?? undefined} className="md:w-64">
          {(field) => (
            <Input
              {...field}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                setDraftError(null);
              }}
            />
          )}
        </FormField>
        <div className="flex flex-wrap gap-2">
          <Button type="submit">
            <Search className="h-4 w-4" aria-hidden="true" />
            Consultar
          </Button>
          <Button type="button" variant="secondary" onClick={onCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Crear plan
          </Button>
        </div>
      </form>

      {planId !== null && (
        missing ? (
          <ApiErrorState title={`No existe el plan ${planId}`} message="Revisa el número o crea un plan nuevo." />
        ) : (
          <DataBoundary
            view={view}
            what="el plan"
            skeleton={<div aria-hidden="true" className="h-40 animate-pulse rounded-lg bg-surface-muted" />}
            empty={<EmptyState variant="no-data" title="No se encontró el plan" />}
            onRetry={onRetry}
          >
            {(plan) => <PlanCard plan={plan} busy={busy} onActivate={onActivate} onDeactivate={onDeactivate} onEvaluate={onEvaluate} onEditRules={onEditRules} />}
          </DataBoundary>
        )
      )}
    </section>
  );
}

function PlanCard({
  plan,
  busy,
  onActivate,
  onDeactivate,
  onEvaluate,
  onEditRules,
}: {
  plan: MaintenanceSchedule;
  busy: boolean;
  onActivate: () => void;
  onDeactivate: () => void;
  onEvaluate: () => void;
  onEditRules: () => void;
}) {
  const rules = plan.rules ?? [];
  return (
    <article aria-labelledby={`plan-${plan.id}-title`} className="space-y-5 rounded-lg border border-border bg-surface p-5">
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <h3 id={`plan-${plan.id}-title`} className="min-w-0 text-base font-semibold text-text">
          {`Plan ${plan.id} · `}
          <EntityLink kind="vehicle" id={plan.vehicleId} />
        </h3>
        <StatusBadge domain="maintenance.plan" value={plan.status} />
      </header>
      <DetailList
        columns={2}
        items={[
          { label: 'Última evaluación', value: formatDateTime(plan.lastEvaluationAt) },
          { label: 'Próxima evaluación', value: formatDateTime(plan.nextEvaluationAt) },
        ]}
      />
      <section className="space-y-3">
        <h4 className="text-sm font-semibold text-text">Reglas</h4>
        {rules.length === 0 ? (
          <p className="text-sm text-text-muted">Sin reglas registradas.</p>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2">
            {rules.map((rule, index) => (
              <li key={`${rule.name}-${index}`} className="rounded-lg border border-border p-3 text-sm">
                <p className="font-medium text-text">{rule.name}</p>
                <p className="mt-1 text-text-muted">{formatRuleThresholds(rule)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        {plan.status === 'ACTIVE' ? (
          <Button variant="secondary" disabled={busy} onClick={onDeactivate}>
            Desactivar
          </Button>
        ) : (
          <Button disabled={busy} onClick={onActivate}>
            Activar
          </Button>
        )}
        <Button variant="secondary" disabled={busy} onClick={onEvaluate}>
          Evaluar
        </Button>
        <Button variant="secondary" disabled={busy} onClick={onEditRules}>
          Cambiar reglas
        </Button>
      </div>
    </article>
  );
}
