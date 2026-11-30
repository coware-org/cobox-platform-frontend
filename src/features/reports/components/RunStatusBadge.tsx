import { Badge } from '@/components/ui';
import { cn } from '@/utils';
import type { ReportRunStatus } from '../types';

const STYLES: Record<ReportRunStatus, { label: string; className: string }> = {
  PENDING: { label: 'Generando', className: 'bg-amber-50 text-[#B45309]' },
  COMPLETED: { label: 'Completado', className: 'bg-teal-50 text-[#0F766E]' },
  FAILED: { label: 'Fallido', className: 'bg-red-50 text-[#DC2626]' },
};

export function RunStatusBadge({ status }: { status: ReportRunStatus }) {
  const style = STYLES[status];
  return <Badge className={cn(style.className)}>{style.label}</Badge>;
}
