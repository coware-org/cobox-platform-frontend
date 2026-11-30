import type { TicketStatus } from './types';

export function statusStepIndex(status: TicketStatus): number {
  const order: TicketStatus[] = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
  return order.indexOf(status);
}
