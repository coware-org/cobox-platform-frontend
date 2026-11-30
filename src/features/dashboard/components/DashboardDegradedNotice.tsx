import { TriangleAlert } from 'lucide-react';

const SECTION_LABELS: Record<string, string> = {
  fleet: 'Flota (vehiculos, conductores y rutas)',
  deliveries: 'Ordenes',
  incidents: 'Incidentes',
  maintenance: 'Mantenimiento',
};

type DashboardDegradedNoticeProps = {
  sections: Record<string, string>;
};

export function DashboardDegradedNotice({ sections }: DashboardDegradedNoticeProps) {
  const entries = Object.entries(sections);
  if (entries.length === 0) return null;

  return (
    <div role="alert" className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800">
      <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 text-sm">
        <p className="font-semibold">Parte del dashboard no esta disponible</p>
        <p className="mt-1">Sus cifras se muestran como "No disponible", no como 0.</p>
        <ul className="mt-2 space-y-1">
          {entries.map(([section, reason]) => (
            <li key={section}>
              <span className="font-medium">{SECTION_LABELS[section] ?? section}:</span> {reason}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
