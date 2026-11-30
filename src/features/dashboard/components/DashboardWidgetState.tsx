import { CircleSlash } from 'lucide-react';

/** Seccion caida o conteo ausente: no es un cero, es un dato que no tenemos. */
export function DashboardUnavailableState({ reason }: { reason: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-sm text-slate-700">
      <CircleSlash className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-medium">No disponible</p>
        <p className="mt-0.5 text-xs text-slate-600">{reason}</p>
      </div>
    </div>
  );
}

/** Dato real sin registros: se dice una vez y con las mismas palabras en cada widget. */
export function DashboardEmptyState({ message }: { message: string }) {
  return <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-600">{message}</p>;
}
