import { formatApiDate, formatApiDateTime } from '@/utils/dates';
import type { TicketStatus } from './types';

const dateOptions: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
};

export function formatDate(value: string | null | undefined): string {
  return formatApiDateTime(value, dateOptions);
}

export function shortDate(value: string | null | undefined): string {
  return formatApiDate(value, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function statusStepIndex(status: TicketStatus): number {
  const order: TicketStatus[] = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
  return order.indexOf(status);
}