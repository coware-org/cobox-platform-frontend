import type { Ticket, SupportUser } from '../types';
import { TicketMobileCard, TicketRow } from './TicketRow';

type TicketTableProps = {
  tickets: Ticket[];
  users: SupportUser[];
  onView: (ticket: Ticket) => void;
  onEdit: (ticket: Ticket) => void;
  onDelete: (ticket: Ticket) => void;
};

const columns = ['ID', 'Título', 'Categoría', 'Prioridad', 'Estado', 'Actualizado', 'Acciones'];

export function TicketTable({ tickets, users, onView, onEdit, onDelete }: TicketTableProps) {
  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface xl:block">
        <table className="w-full">
          <caption className="sr-only">Tickets de soporte</caption>
          <thead>
            <tr className="bg-surface-muted text-left text-xs font-semibold uppercase tracking-wide text-text-muted">
              {columns.map((col) => (
                <th key={col} scope="col" className="px-4 py-3">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="text-sm">
            {tickets.map((ticket) => (
              <TicketRow
                key={ticket.id}
                ticket={ticket}
                users={users}
                onView={onView}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 xl:hidden">
        {tickets.map((ticket) => (
          <TicketMobileCard
            key={ticket.id}
            ticket={ticket}
            users={users}
            onView={onView}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    </>
  );
}