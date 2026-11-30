import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, EmptyState } from '@/components/ui';
import { formatStatusLabel } from '../utils/formatters';
import { statusChartRows } from '../utils/statusChart';

/** Ancho maximo de barra: con pocas categorias Recharts reparte todo el ancho y salen bloques. */
export const STATUS_BAR_MAX_SIZE = 48;

type DashboardStatusChartProps = {
  title: string;
  data: Record<string, number>;
  /** Orden fijo del dominio (ver STATUS_ORDER); las categorias que falten se pintan con 0. */
  order: readonly string[];
  emptyMessage: string;
  /** Un dominio de pendientes (mantenimiento abierto): vacío es "nada pendiente", con check. */
  pending?: boolean;
  /** Seccion degradada: se dice "No disponible" con el motivo, nunca el mensaje de vacio. */
  unavailableReason?: string | null;
  color?: string;
  /** Color por categoria, p. ej. por severidad. Las etiquetas del eje siguen llevando el texto. */
  colors?: Record<string, string>;
};

export function DashboardStatusChart({
  title,
  data,
  order,
  emptyMessage,
  pending = false,
  unavailableReason,
  color = '#0F766E',
  colors,
}: DashboardStatusChartProps) {
  const chartData = statusChartRows(data, order);
  const total = chartData.reduce((sum, row) => sum + row.value, 0);

  return (
    <Card className="p-4">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-slate-950">{title}</h2>
      </div>
      {unavailableReason ? (
        <EmptyState variant="unavailable" compact reason={unavailableReason} />
      ) : total === 0 ? (
        <EmptyState variant={pending ? 'clear' : 'no-data'} compact title={emptyMessage} />
      ) : (
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748B' }} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748B' }} />
              <Tooltip
                cursor={{ fill: '#F1F5F9' }}
                contentStyle={{ border: '1px solid #E2E8F0', borderRadius: 8, fontSize: 12 }}
                formatter={(value) => [Number(value).toLocaleString('es-PE'), 'Total']}
                labelFormatter={(_, payload) => formatStatusLabel(String(payload?.[0]?.payload?.status ?? ''))}
              />
              <Bar dataKey="value" fill={color} radius={[6, 6, 0, 0]} maxBarSize={STATUS_BAR_MAX_SIZE}>
                {chartData.map((row) => (
                  <Cell key={row.status} fill={colors?.[row.status] ?? color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
