import { ArrowDown, ArrowUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Card } from '@/components/ui';
import { driverLabel } from '../model/driverNames';
import { formatValue } from '../model/format';
import type { DriverRow } from '../model/templates';
import { usePrintMode } from './printMode';

type Column = { key: keyof DriverRow | 'name'; label: string; pct?: boolean; printLabel?: string };

const COLUMNS: Column[] = [
  { key: 'name', label: 'Conductor' },
  { key: 'deliveries', label: 'Entregas' },
  { key: 'deliveriesOnTime', label: 'A tiempo' },
  { key: 'onTimeRatePct', label: '% a tiempo', pct: true },
  { key: 'routesCompleted', label: 'Rutas' },
  { key: 'routesOnTime', label: 'Rutas a tiempo' },
  { key: 'incidentsReported', label: 'Incidentes' },
  { key: 'analysesNeedsReview', label: 'En revision' },
  { key: 'analysesFraudSuspected', label: 'Fraude sospechado', printLabel: 'Fraude' },
];

export function DriverTable({ rows, names }: { rows: DriverRow[]; names: Map<string, string> }) {
  const print = usePrintMode();
  const [sort, setSort] = useState<{ key: Column['key']; desc: boolean }>({ key: 'deliveries', desc: true });

  const sorted = useMemo(() => {
    const value = (row: DriverRow) => (sort.key === 'name' ? driverLabel(row.driverId, names) : row[sort.key]);
    return [...rows].sort((a, b) => {
      const left = value(a);
      const right = value(b);
      if (left == null && right == null) return 0;
      if (left == null) return 1;
      if (right == null) return -1;
      const order = typeof left === 'string' ? left.localeCompare(String(right)) : Number(left) - Number(right);
      return sort.desc ? -order : order;
    });
  }, [rows, names, sort]);

  if (rows.length === 0) {
    return (
      <Card className="p-4 text-sm text-slate-500">Ningun conductor tuvo actividad esta semana.</Card>
    );
  }

  return (
    <Card className="overflow-x-auto p-0 print:overflow-visible">
      <table className={print ? 'w-full table-fixed text-[10px] leading-tight' : 'w-full min-w-[760px] text-sm'}>
        <thead className={print ? 'bg-slate-50 text-left text-[10px] text-slate-500' : 'bg-slate-50 text-left text-xs uppercase text-slate-500'}>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column.key} className={print ? (column.key === 'name' ? 'w-[22%] break-words px-2 py-2 align-bottom font-medium' : 'break-words px-1.5 py-2 align-bottom font-medium') : 'px-4 py-3 font-medium'}>
                {print ? (column.printLabel ?? column.label) : (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                    onClick={() => setSort((current) => ({ key: column.key, desc: current.key === column.key ? !current.desc : true }))}
                  >
                    {column.label}
                    {sort.key === column.key ? (sort.desc ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />) : null}
                  </button>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {sorted.map((row) => (
            <tr key={row.driverId}>
              <td className={print ? 'break-words px-2 py-2 font-medium text-slate-950' : 'px-4 py-3 font-medium text-slate-950'}>{driverLabel(row.driverId, names)}</td>
              {COLUMNS.slice(1).map((column) => (
                <td key={column.key} className={print ? 'px-1.5 py-2 text-slate-700' : 'px-4 py-3 text-slate-700'}>
                  {formatValue(row[column.key as keyof DriverRow] as number | null, column.pct ? 'pct' : 'count')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
