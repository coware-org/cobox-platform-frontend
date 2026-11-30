import { Eye, Pencil, Trash2, UserRound } from 'lucide-react';
import { formatDateTime } from '@/lib/format';
import type { Ticket, SupportUser } from '../types';
import { Button, StatusBadge } from '@/components/ui';

type TicketRowProps = {
  ticket: Ticket;
  users: SupportUser[];
  onView: (ticket: Ticket) => void;
  onEdit: (ticket: Ticket) => void;
  onDelete: (ticket: Ticket) => void;
};

function resolveUserName(users: SupportUser[], id: string | null): string {
  if (!id) return 'Sin asignar';
  const found = users.find((user) => user.id === id);
  return found ? found.name : id;
}

function shortId(id: unknown): string {
  if (id == null) return '—';
  const str = String(id);
  return str.length > 8 ? `${str.slice(0, 8)}…` : str;
}

export function TicketRow({ ticket, users, onView, onEdit, onDelete }: TicketRowProps) {
  const assignedName = resolveUserName(users, ticket.assignedTo);

  return (
    <tr className="border-t border-border transition-colors hover:bg-canvas">
      <td className="px-4 py-3 align-top">
        <span className="font-mono text-xs text-text-muted" title={String(ticket.id)}>{shortId(ticket.id)}</span>
      </td>
      <td className="px-4 py-3 align-top">
        <p className="font-semibold text-text">{ticket.title}</p>
        <div className="mt-1 flex items-center gap-1 text-xs text-text-muted">
          <UserRound className="h-3 w-3" aria-hidden="true" />
          <span>{assignedName}</span>
        </div>
      </td>
      <td className="px-4 py-3 align-top">
        <StatusBadge domain="ticket.category" value={ticket.category} withIcon={false} />
      </td>
      <td className="px-4 py-3 align-top">
        <StatusBadge domain="ticket.priority" value={ticket.priority} />
      </td>
      <td className="px-4 py-3 align-top">
        <StatusBadge domain="ticket.status" value={ticket.status} />
      </td>
      <td className="px-4 py-3 align-top">
        <span className="whitespace-nowrap text-sm text-text-muted">{formatDateTime(ticket.updatedAt)}</span>
      </td>
      <td className="px-4 py-3 align-top">
        <div className="flex items-center gap-1">
          <Button variant="ghost" className="h-8 w-8 p-0" onClick={() => onView(ticket)} aria-label={`Ver ${ticket.title}`}>
            <Eye className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button variant="ghost" className="h-8 w-8 p-0" onClick={() => onEdit(ticket)} aria-label={`Editar ${ticket.title}`}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button variant="danger" className="h-8 w-8 p-0" onClick={() => onDelete(ticket)} aria-label={`Eliminar ${ticket.title}`}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </td>
    </tr>
  );
}

export function TicketMobileCard({ ticket, users, onView, onEdit, onDelete }: TicketRowProps) {
  const assignedName = resolveUserName(users, ticket.assignedTo);
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs text-text-muted" title={String(ticket.id)}>{shortId(ticket.id)}</span>
        <StatusBadge domain="ticket.category" value={ticket.category} withIcon={false} />
      </div>
      <p className="mt-2 font-semibold text-text">{ticket.title}</p>
      <div className="mt-1 flex items-center gap-1 text-xs text-text-muted">
        <UserRound className="h-3 w-3" aria-hidden="true" />
        <span>{assignedName}</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <StatusBadge domain="ticket.priority" value={ticket.priority} />
        <StatusBadge domain="ticket.status" value={ticket.status} />
      </div>
      <p className="mt-2 text-xs text-text-muted">Actualizado: {formatDateTime(ticket.updatedAt)}</p>
      <div className="mt-3 flex items-center gap-2">
        <Button variant="secondary" className="h-8 flex-1" onClick={() => onView(ticket)}>
          <Eye className="h-4 w-4" aria-hidden="true" /> Ver
        </Button>
        <Button variant="secondary" className="h-8 flex-1" onClick={() => onEdit(ticket)}>
          <Pencil className="h-4 w-4" aria-hidden="true" /> Editar
        </Button>
        <Button variant="danger" className="h-8 flex-1" onClick={() => onDelete(ticket)}>
          <Trash2 className="h-4 w-4" aria-hidden="true" /> Eliminar
        </Button>
      </div>
    </div>
  );
}
