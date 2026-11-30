import { OctagonAlert, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui';
import { cn } from '@/utils';
import { formatStatusLabel } from '../utils/formatters';

type StatusTone = 'ok' | 'info' | 'warning' | 'high' | 'critical' | 'neutral';

// Texto text-xs: todos los pares pasan AA (>= 4.5:1). warning/high/critical/neutral usan los mismos
// tonos que SeverityBadge (amber-700, red-700, purple-700, slate-700 sobre su -50/-100).
const toneClasses: Record<StatusTone, string> = {
  ok: 'bg-teal-50 text-[#0F766E]',
  info: 'bg-blue-50 text-[#2563EB]',
  warning: 'bg-amber-50 text-amber-700',
  high: 'bg-red-50 text-red-700',
  critical: 'bg-purple-50 text-purple-700',
  neutral: 'bg-slate-100 text-slate-700',
};

// El color no es el unico canal: las alarmas llevan forma propia ademas de la etiqueta.
const toneIcons: Partial<Record<StatusTone, LucideIcon>> = {
  high: TriangleAlert,
  critical: OctagonAlert,
};

const statusTone: Record<string, StatusTone> = {
  ACTIVE: 'ok',
  AVAILABLE: 'ok',
  COMPLETED: 'ok',
  DELIVERED: 'ok',
  OPERATIONAL: 'ok',
  RESOLVED: 'ok',
  IN_PROGRESS: 'info',
  IN_TRANSIT: 'info',
  ON_ROUTE: 'info',
  PROCESSING: 'info',
  READY_FOR_DISPATCH: 'info',
  SCHEDULED: 'info',
  IN_MAINTENANCE: 'warning',
  MEDIUM: 'warning',
  ON_BREAK: 'warning',
  OPEN: 'warning',
  PENDING: 'warning',
  ESCALATED: 'high',
  HIGH: 'high',
  OUT_OF_SERVICE: 'high',
  CRITICAL: 'critical',
  // Terminales o inactivos: neutros, no alarma.
  CANCELLED: 'neutral',
  CLOSED: 'neutral',
  INACTIVE: 'neutral',
  LOW: 'neutral',
  PLANNED: 'neutral',
  RECEIVED: 'neutral',
  UNAVAILABLE: 'neutral',
};

type DashboardStatusBadgeProps = {
  value: string | null | undefined;
};

export function DashboardStatusBadge({ value }: DashboardStatusBadgeProps) {
  const status = value ?? 'UNKNOWN';
  const tone = statusTone[status] ?? 'neutral';
  const Icon = toneIcons[tone];
  return (
    <Badge className={cn('gap-1 whitespace-nowrap', toneClasses[tone])}>
      {Icon ? <Icon className="h-3 w-3 shrink-0" aria-hidden="true" /> : null}
      {formatStatusLabel(status)}
    </Badge>
  );
}
