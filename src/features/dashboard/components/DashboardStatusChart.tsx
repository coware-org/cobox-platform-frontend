import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, EmptyState } from '@/components/ui';
import { statusSpec, type StatusDomain } from '@/lib/domain/statuses';
import { formatNumber } from '@/lib/format';
import { COLOR_TOKENS, STATUS_TONES } from '@/lib/tokens';
import { statusChartRows } from '../utils/statusChart';

/** Ancho maximo de barra: con pocas categorias Recharts reparte todo el ancho y salen bloques. */
export const STATUS_BAR_MAX_SIZE = 48;

type DashboardStatusChartProps = {
  title: string;
  /** Las etiquetas del eje salen del mapa de estados, igual que los badges. */
  domain?: StatusDomain;
  data: Record<string, number>;
  /** Orden fijo del dominio (ver STATUS_ORDER); las categorias que falten se pintan con 0. */
  order: readonly string[];
  emptyMessage: string;
  /** Un dominio de pendientes (mantenimiento abierto): vacío es "nada pendiente", con check. */
  pending?: boolean;
  /** Seccion degradada: se dice "No disponible" con el motivo, nunca el mensaje de vacio. */
  unavailableReason?: string | null;
  /** Cada barra con el relleno de su tono (por severidad). Las etiquetas del eje siguen llevando el texto. */
  colorByTone?: boolean;
};

export function DashboardStatusChart({
  title,
  domain,
  data,
  order,
  emptyMessage,
  pending = false,
  unavailableReason,
  colorByTone = false,
}: DashboardStatusChartProps) {
  const chartData = statusChartRows(data, order, domain ? (status) => statusSpec(domain, status).label : undefined);
  const color = STATUS_TONES.neutral.fill;
  const barColor = (status: string) => (domain && colorByTone ? STATUS_TONES[statusSpec(domain, status).tone].fill : color);
  const total = chartData.reduce((sum, row) => sum + row.value, 0);

  return (
    <Card className="p-4">
      <h2 className="mb-2 text-base font-semibold text-text">{title}</h2>
      {unavailableReason ? (
        <EmptyState variant="unavailable" compact reason={unavailableReason} />
      ) : total === 0 ? (
        <EmptyState variant={pending ? 'clear' : 'no-data'} compact title={emptyMessage} />
      ) : (
        <ResponsiveContainer width="100%" height={chartData.length * 25 + 26}>
          <BarChart layout="vertical" data={chartData} margin={{ top: 2, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={COLOR_TOKENS.border} horizontal={false} />
            <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} height={24} tick={{ fontSize: 12, fill: COLOR_TOKENS['text-muted'] }} />
            <YAxis type="category" dataKey="label" width="auto" interval={0} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: COLOR_TOKENS['text-muted'] }} />
            <Tooltip
              cursor={{ fill: COLOR_TOKENS['surface-muted'] }}
              contentStyle={{ border: `1px solid ${COLOR_TOKENS.border}`, borderRadius: 8, fontSize: 12 }}
              formatter={(value) => [formatNumber(Number(value)), 'Total']}
              labelFormatter={(_, payload) => String(payload?.[0]?.payload?.label ?? '')}
            />
            <Bar dataKey="value" fill={color} radius={[0, 4, 4, 0]} maxBarSize={STATUS_BAR_MAX_SIZE}>
              {chartData.map((row) => (
                <Cell key={row.status} fill={barColor(row.status)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}
