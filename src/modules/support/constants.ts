import { statusSpec, type StatusDomain } from '@/lib/domain/statuses';
import type {
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from './types';

export type Option<T extends string> = {
  label: string;
  value: T;
};

const options = <T extends string>(domain: StatusDomain, values: T[]): Option<T>[] =>
  values.map((value) => ({ value, label: statusSpec(domain, value).label }));

/** Las etiquetas salen del mapa único de estados (ux-foundations R2): "En curso", no "En Proceso". */
export const categoryOptions = options<TicketCategory>('ticket.category', [
  'LOGIN', 'GPS', 'CAMERA', 'SYNCHRONIZATION', 'APPLICATION_ERROR', 'OTHER',
]);

export const priorityOptions = options<TicketPriority>('ticket.priority', ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

export const statusOptions = options<TicketStatus>('ticket.status', ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']);

export const filterStatusOptions: Option<TicketStatus | 'ALL'>[] = [
  { label: 'Todos', value: 'ALL' },
  ...statusOptions,
];

export const filterPriorityOptions: Option<TicketPriority | 'ALL'>[] = [
  { label: 'Todas', value: 'ALL' },
  ...priorityOptions,
];

export const filterCategoryOptions: Option<TicketCategory | 'ALL'>[] = [
  { label: 'Todas', value: 'ALL' },
  ...categoryOptions,
];

export const ticketStatusFlow: TicketStatus[] = [
  'OPEN',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
];

export const ticketsQueryKey = ['tickets'] as const;