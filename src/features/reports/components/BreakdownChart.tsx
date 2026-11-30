import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card } from '@/components/ui';
import { formatNumber } from '@/lib/format';
import { COLOR_TOKENS } from '@/lib/tokens';
import { usePrintMode } from './printMode';
import type { BreakdownRow } from '../model/templates';

type BreakdownChartProps = { title: string; rows: BreakdownRow[]; emptyMessage: string; color?: string };

export function BreakdownChart({ title, rows, emptyMessage, color = COLOR_TOKENS.brand }: BreakdownChartProps) {
  const print = usePrintMode();
  const data = rows.map((row) => ({ label: row.label, value: row.value ?? 0 }));
  const hasData = data.some((row) => row.value > 0);
  return (
    <Card className="report-print-block p-4">
      <h3 className="mb-4 text-sm font-semibold text-text">{title}</h3>
      {hasData ? (
        <div style={{ height: Math.max(160, data.length * 36) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={COLOR_TOKENS.border} horizontal={false} />
              <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: COLOR_TOKENS['text-muted'] }} />
              <YAxis type="category" dataKey="label" width={140} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: COLOR_TOKENS['text-muted'] }} />
              <Tooltip
                cursor={{ fill: COLOR_TOKENS['surface-muted'] }}
                contentStyle={{ border: `1px solid ${COLOR_TOKENS.border}`, borderRadius: 8, fontSize: 12 }}
                formatter={(value) => [formatNumber(Number(value)), 'Total']}
              />
              <Bar isAnimationActive={!print} dataKey="value" fill={color} radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-border text-sm text-text-muted">
          {emptyMessage}
        </div>
      )}
    </Card>
  );
}
