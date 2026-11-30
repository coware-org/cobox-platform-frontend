import { Check } from 'lucide-react';
import { motion } from 'framer-motion';
import { statusSpec } from '@/lib/domain/statuses';
import { ticketStatusFlow } from '../constants';
import type { TicketStatus } from '../types';
import { statusStepIndex } from '../utils';
import { cn } from '@/utils';

type TicketTimelineProps = {
  status: TicketStatus;
};

/** Avance del ticket por los estados del flujo, con las etiquetas del mapa único (sin el código crudo). */
export function TicketTimeline({ status }: TicketTimelineProps) {
  const currentIndex = statusStepIndex(status);
  const totalSteps = ticketStatusFlow.length;
  const progress = totalSteps > 1 ? (Math.max(currentIndex, 0) / (totalSteps - 1)) * 100 : 0;

  return (
    <div className="space-y-4">
      <div className="relative">
        <div className="absolute left-0 right-0 top-4 h-1 rounded-full bg-border" />
        <motion.div
          className="absolute left-0 top-4 h-1 rounded-full bg-brand"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        />
        <ol className="relative flex justify-between">
          {ticketStatusFlow.map((step, index) => {
            const reached = index <= currentIndex;
            return (
              <li key={step} aria-current={index === currentIndex ? 'step' : undefined} className="flex w-1/4 flex-col items-center gap-2">
                <div
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full border-2 transition-colors',
                    reached ? 'border-brand bg-brand text-surface' : 'border-border bg-surface text-text-muted',
                  )}
                >
                  {reached ? <Check className="h-4 w-4" aria-hidden="true" /> : <span className="text-xs">{index + 1}</span>}
                </div>
                <span className={cn('text-center text-xs font-medium', reached ? 'text-text' : 'text-text-muted')}>
                  {statusSpec('ticket.status', step).label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
