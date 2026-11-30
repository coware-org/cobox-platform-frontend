import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card } from '@/components/ui';
import { usePrintMode } from './printMode';
import type { BreakdownRow } from '../model/templates';

type BreakdownChartProps = { title: string; rows: BreakdownRow[]; emptyMessage: string; color?: string };

export function BreakdownChart({ title, rows, emptyMessage, color = '#0F766E' }: BreakdownChartProps) {
  const print = usePrintMode();
  const data = rows.map((row) => ({ label: row.label, value: row.value ?? 0 }));
  const hasData = data.some((row) => row.value > 0);
  return (
    <Card className="report-print-block p-4">
      <h3 className="mb-4 text-sm font-semibold text-slate-950">{title}</h3>
      {hasData ? (
        <div style={{ height: Math.max(160, data.length * 36) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
              <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748B' }} />
              <YAxis type="category" dataKey="label" width={140} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#334155' }} />
              <Tooltip
                cursor={{ fill: '#F1F5F9' }}
                contentStyle={{ border: '1px solid #E2E8F0', borderRadius: 8, fontSize: 12 }}
                formatter={(value) => [Number(value).toLocaleString('es-PE'), 'Total']}
              />
              <Bar isAnimationActive={!print} dataKey="value" fill={color} radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-500">
          {emptyMessage}
        </div>
      )}
    </Card>
  );
}
