import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card } from '@/components/ui';
import { COLOR_TOKENS, STATUS_TONES } from '@/lib/tokens';
import { usePrintMode } from './printMode';
import { formatValue } from '../model/format';
import type { TrendPoint } from '../model/templates';

export function TrendChart({ points, missingNote }: { points: TrendPoint[]; missingNote: string | null }) {
  const print = usePrintMode();
  return (
    <Card className="report-print-block p-4">
      <h3 className="mb-4 text-sm font-semibold text-text">Tendencia de 3 meses</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 4, right: 16, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={COLOR_TOKENS.border} vertical={false} />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: COLOR_TOKENS['text-muted'] }} />
            <YAxis domain={[0, 100]} unit=" %" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: COLOR_TOKENS['text-muted'] }} />
            <Tooltip
              contentStyle={{ border: `1px solid ${COLOR_TOKENS.border}`, borderRadius: 8, fontSize: 12 }}
              formatter={(value, name) => [formatValue(value == null ? null : Number(value), 'pct'), name]}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line isAnimationActive={!print} type="monotone" dataKey="deliveryOnTimeRatePct" name="Entregas a tiempo" stroke={COLOR_TOKENS.brand} strokeWidth={2} connectNulls />
            <Line isAnimationActive={!print} type="monotone" dataKey="routeOnTimeRatePct" name="Puntualidad de rutas" stroke={STATUS_TONES.info.fill} strokeWidth={2} connectNulls />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {missingNote ? <p className="mt-3 text-xs text-text-muted">{missingNote}</p> : null}
    </Card>
  );
}
