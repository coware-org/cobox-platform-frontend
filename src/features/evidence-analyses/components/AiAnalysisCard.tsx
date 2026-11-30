import type { ReactNode } from 'react';
import { Info, ServerCrash } from 'lucide-react';
import { StatusBadge } from '@/components/ui';
import { cn } from '@/utils';
import { formatApiDateTime } from '@/utils/dates';
import { alertMessageText, alertTypeLabel } from '@/utils/smartvisionLabels';
import {
  formatPercent01,
  formatPercent100,
  measuredText,
  sharedNotApplicableReason,
  toAiAnalysisView,
  type AiAnalysisContext,
  type Measured,
  type Tone,
} from '../services/aiAnalysis';
import type { EvidenceAnalysisDetailView } from '../types';

/** Alerta que origino la vista, en el contexto `alert`. */
export type AiAnalysisCardAlert = {
  type: string | null;
  message: string | null;
  messageCode: string | null;
  messageParams: Record<string, unknown>;
};

type AiAnalysisCardProps = {
  context: AiAnalysisContext;
  analysis: EvidenceAnalysisDetailView;
  alert?: AiAnalysisCardAlert | null;
};

// Solo tokens (ux-foundations R1.5): el `fill` del tono para la marca y su `bg`/`border` para la caja.
const toneDot: Record<Tone, string> = {
  ok: 'bg-status-ok-fill',
  warn: 'bg-status-warning-fill',
  bad: 'bg-status-critical-fill',
  neutral: 'bg-status-neutral-fill',
};

const toneBox: Record<Tone, string> = {
  ok: 'border-status-ok-border bg-status-ok-bg',
  warn: 'border-status-warning-border bg-status-warning-bg',
  bad: 'border-status-critical-border bg-status-critical-bg',
  neutral: 'border-border bg-surface-muted',
};

/** Un valor medido, o "No medido" / "No aplica" en gris con el motivo debajo. Nunca un 0 inventado. */
function MeasuredValue<T>({
  item,
  format,
  missingLabel,
}: {
  item: Measured<T>;
  format: (value: T) => ReactNode;
  /** Sustituye a "No medido" cuando el dominio tiene un nombre propio (p. ej. "No evaluado"). */
  missingLabel?: string;
}) {
  if (item.kind === 'value') return <>{format(item.value)}</>;
  return (
    <span className="text-text-muted" data-measured={item.kind}>
      {item.kind === 'not_measured' && missingLabel ? missingLabel : measuredText(item, () => '')}
      <span className="mt-0.5 flex items-start gap-1 text-xs font-normal text-text-muted">
        <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
        {item.reason}
      </span>
    </span>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-text-muted">{label}</dt>
      <dd className="mt-1 text-sm text-text">{children}</dd>
    </div>
  );
}

function Section({ title, children, emphasis = false }: { title: string; children: ReactNode; emphasis?: boolean }) {
  return (
    <section
      aria-label={title}
      className={cn('rounded-lg border p-3', emphasis ? 'border-brand bg-surface' : 'border-border bg-surface')}
    >
      <h4 className={cn('text-xs uppercase', emphasis ? 'font-semibold text-brand' : 'text-text-muted')}>{title}</h4>
      <div className="mt-2 space-y-3">{children}</div>
    </section>
  );
}

function headerFor(context: AiAnalysisContext, evidenceTypeLabel: string) {
  if (context === 'alert') return { title: 'Por qué se generó esta alerta', subtitle: `Análisis de la evidencia · ${evidenceTypeLabel}` };
  if (context === 'incident') return { title: 'Evidencia de origen del incidente', subtitle: evidenceTypeLabel };
  return { title: `Análisis de la evidencia · ${evidenceTypeLabel}`, subtitle: null };
}

/**
 * Componente canonico del analisis de IA (R10.1), el mismo en el historial (`evidence`), en la
 * alerta (`alert`) y en el incidente (`incident`). Cambian el encabezado y el enfasis:
 * - `alert`: el porque es protagonista (con el mensaje de la alerta); detalles tecnicos plegados.
 * - `incident`: conclusion compacta; detalles tecnicos plegados.
 * - `evidence`: la ficha completa, con los detalles tecnicos abiertos.
 */
export function AiAnalysisCard({ context, analysis, alert = null }: AiAnalysisCardProps) {
  const view = toAiAnalysisView(analysis);
  const header = headerFor(context, view.evidenceTypeLabel);
  const alertMessage = context === 'alert' && alert
    ? alertMessageText(alert.messageCode, alert.messageParams, alert.message)
    : null;
  const { technical } = view;
  // Una foto de entrega no pasa por la validación dimensional: se dice una vez, no cuatro (U11).
  const notApplicable = sharedNotApplicableReason(view.dimensions);

  return (
    <article className="space-y-3" data-context={context} aria-label={header.title}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-text">{header.title}</h3>
          {header.subtitle ? <p className="text-xs text-text-muted">{header.subtitle}</p> : null}
        </div>
        <StatusBadge domain="analysis.status" value={view.status} size="sm" />
      </header>

      <Section title="Conclusión">
        <div className={cn('rounded-md border px-3 py-2', toneBox[view.conclusion.tone])}>
          <p className={cn('text-text', context === 'incident' ? 'text-sm' : 'text-sm font-medium')}>
            {view.conclusion.headline}
          </p>
        </div>
        {context !== 'incident' || view.conclusion.verdictLabel ? (
          <dl className="grid gap-3 sm:grid-cols-2">
            <Field label="Veredicto">{view.conclusion.verdictLabel ?? 'Sin veredicto dimensional'}</Field>
            {context !== 'incident' ? (
              <Field label="Acción recomendada">{view.conclusion.action ?? 'Sin recomendación'}</Field>
            ) : null}
          </dl>
        ) : null}
      </Section>

      <Section title="Por qué" emphasis={context === 'alert'}>
        {alert ? (
          <div>
            <p className="text-xs font-medium text-text-muted">Alerta</p>
            <p className="mt-1 text-sm font-medium text-text">
              {alertTypeLabel(alert.type, alert.message, alert.messageCode)}
            </p>
            {alertMessage ? <p className="mt-1 text-sm text-text">{alertMessage}</p> : null}
          </div>
        ) : null}

        {view.reasons.length > 0 ? (
          <ul className="space-y-1.5">
            {view.reasons.map((reason) => (
              <li key={reason.code} className="text-xs text-text">
                <span
                  className={cn(
                    'mr-1 inline-flex items-center rounded-full px-2 py-0.5 font-medium',
                    reason.known ? 'bg-surface-muted text-text' : 'border border-dashed border-border bg-surface text-text',
                  )}
                >
                  {reason.label}
                </span>
                {reason.explanation}
              </li>
            ))}
          </ul>
        ) : null}

        {view.notice ? (
          <p role="note" className="rounded-md border border-status-warning-border bg-status-warning-bg px-3 py-2 text-xs text-status-warning-fg">
            {view.notice}
          </p>
        ) : null}

        {view.degradations.length > 0 || view.failure ? (
          <div className="rounded-md border border-border bg-surface-muted px-3 py-2">
            <p className="flex items-center gap-1 text-xs font-medium text-text">
              <ServerCrash className="h-3.5 w-3.5" aria-hidden="true" />
              Fallos del sistema: no son culpa del conductor
            </p>
            <ul className="mt-1.5 space-y-1">
              {view.failure ? (
                <li className="text-xs text-text">
                  <span className="font-medium text-text">{view.failure.label}</span>
                  {view.failure.code ? <span className="ml-1 font-mono text-xs text-text-muted">({view.failure.code})</span> : null}
                </li>
              ) : null}
              {view.degradations.map((item) => (
                <li key={item.code} className="text-xs text-text">
                  <span className="font-medium text-text">{item.label}.</span>
                  {item.explanation ? ` ${item.explanation}` : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {!alert && view.reasons.length === 0 && view.degradations.length === 0 && !view.failure && !view.notice ? (
          <p className="text-xs text-text-muted">El análisis no señala ningún motivo.</p>
        ) : null}
      </Section>

      <Section title="Tres dimensiones">
        {notApplicable ? (
          <p className="text-sm text-text-muted" data-measured="not_applicable">
            No aplica a las tres dimensiones ni a la certeza visual
            <span className="mt-0.5 flex items-start gap-1 text-xs font-normal text-text-muted">
              <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
              {notApplicable}
            </span>
          </p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              {([
                ['Visual', view.dimensions.visual],
                ['Geográfica', view.dimensions.geographic],
                ['Contextual', view.dimensions.context],
              ] as const).map(([label, item]) => (
                <div key={label} className="rounded-md border border-border p-2.5">
                  <p className="text-xs font-medium text-text-muted">{label}</p>
                  <div className="mt-1 text-sm font-medium text-text">
                    <MeasuredValue
                      item={item}
                      format={(dimension) => (
                        <span className="flex items-center gap-2">
                          <span className={cn('h-2.5 w-2.5 rounded-full', toneDot[dimension.tone])} aria-hidden="true" />
                          {dimension.label}
                        </span>
                      )}
                    />
                  </div>
                </div>
              ))}
            </div>
            <dl>
              <Field label="Certeza visual (validación dimensional, 0–100 %)">
                <MeasuredValue item={view.dimensions.visualConfidence} format={formatPercent01} />
              </Field>
            </dl>
          </>
        )}
      </Section>

      <Section title="Riesgo de fraude">
        <MeasuredValue
          item={view.fraudRisk}
          missingLabel={analysis.fraudRisk === 'NOT_EVALUATED' ? 'No evaluado' : undefined}
          format={(risk) => (
            <span className="block">
              <span className="flex items-center gap-2 text-sm font-medium text-text">
                <span className={cn('h-2.5 w-2.5 rounded-full', toneDot[risk.tone])} aria-hidden="true" />
                {risk.label}
              </span>
              <span className="mt-0.5 block text-xs text-text-muted">{risk.explanation}</span>
            </span>
          )}
        />
      </Section>

      <Section title="Origen de la captura">
        <dl className="grid gap-3 sm:grid-cols-2">
          <Field label="Captura">
            <MeasuredValue item={view.capture.captureSource} format={(label) => label} />
          </Field>
          <Field label="Ubicación">
            <MeasuredValue item={view.capture.locationSource} format={(label) => label} />
          </Field>
        </dl>
      </Section>

      {context === 'evidence' && (analysis.driverName || analysis.driverId || analysis.routeTitle || analysis.routeId) ? (
        <Section title="Contexto operativo">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Field label="Conductor">{analysis.driverName ?? (analysis.driverId ? `Conductor #${analysis.driverId}` : '-')}</Field>
            <Field label="Ruta">{analysis.routeTitle ?? (analysis.routeId ? `Ruta #${analysis.routeId}` : '-')}</Field>
            <Field label="Vehículo">{analysis.vehiclePlate ?? (analysis.vehicleId ? `Vehículo #${analysis.vehicleId}` : '-')}</Field>
            <Field label="Orden">{analysis.orderLabel ?? (analysis.orderId ? `Orden #${analysis.orderId}` : '-')}</Field>
          </dl>
        </Section>
      ) : null}

      <details className="rounded-lg border border-border bg-surface p-3" open={context === 'evidence'}>
        <summary className="cursor-pointer text-xs uppercase text-text-muted">Detalles técnicos</summary>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Servicios de visión invocados">
            <MeasuredValue
              item={technical.visionServices}
              format={(services) => (
                <ul className="space-y-0.5">
                  {services.map((service) => <li key={service}>{service}</li>)}
                </ul>
              )}
            />
          </Field>
          <Field label="Señal del proveedor de visión (0–100 %)">
            <MeasuredValue item={technical.providerSignal} format={formatPercent100} />
          </Field>
          <Field label="Lectura de texto (OCR)">
            <MeasuredValue item={technical.ocrStatus} format={(label) => label} />
          </Field>
          <Field label="Intentos de procesamiento">
            <MeasuredValue item={technical.attemptCount} format={(count) => String(count)} />
          </Field>
          <Field label="Fecha de análisis">{formatApiDateTime(technical.createdAt)}</Field>
          <Field label="Fecha de finalización">{formatApiDateTime(technical.processedAt)}</Field>
          <Field label="Evidencia"><span className="font-mono text-xs break-all">{view.evidenceId ?? '-'}</span></Field>
        </dl>

        <div className="mt-3">
          <p className="text-xs font-medium text-text-muted">Etiquetas detectadas</p>
          <div className="mt-1 text-sm">
            <MeasuredValue
              item={technical.labels}
              format={(labels) => (
                <span className="flex flex-wrap gap-1">
                  {labels.map((label) => (
                    <span key={label.name} className="inline-flex items-center rounded-full bg-surface-muted px-2 py-0.5 text-xs font-medium text-text">
                      {label.name}
                      {label.confidence !== null ? <span className="ml-1 text-text-muted">{formatPercent100(label.confidence)}</span> : null}
                    </span>
                  ))}
                </span>
              )}
            />
          </div>
        </div>

        {technical.backendSummary ? (
          <div className="mt-3">
            <p className="text-xs font-medium text-text-muted">Resumen del backend</p>
            <p className="mt-1 whitespace-pre-wrap text-xs text-text">{technical.backendSummary}</p>
          </div>
        ) : null}
        {technical.failureDetail ? (
          <div className="mt-3">
            <p className="text-xs font-medium text-text-muted">Detalle del fallo</p>
            <p className="mt-1 whitespace-pre-wrap font-mono text-xs text-text">{technical.failureDetail}</p>
          </div>
        ) : null}
        {technical.ocrText ? (
          <div className="mt-3">
            <p className="text-xs font-medium text-text-muted">Texto detectado</p>
            <p className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap text-sm text-text">{technical.ocrText}</p>
          </div>
        ) : null}
      </details>
    </article>
  );
}
