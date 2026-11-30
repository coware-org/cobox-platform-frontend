import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2, XCircle } from 'lucide-react';
import { Button, Card, DataBoundary, DetailList, EmptyState, Skeleton, StatusBadge, useToast } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import { queryView } from '@/lib/queryView';
import { DeleteDialog, EditTicketModal, TicketTimeline } from '../components';
import { useTicketById, useUpdateTicket, useUsers } from '../hooks';
import type { SupportUser, Ticket } from '../types';

function TicketDetail({ ticket, users }: { ticket: Ticket; users: SupportUser[] }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const updateTicket = useUpdateTicket();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const resolveUserName = (userId: string | null) => {
    if (!userId) return 'Sin asignar';
    const found = users.find((u) => u.id === userId);
    return found ? found.name : userId;
  };

  const handleClose = () => {
    updateTicket.mutate(
      { id: ticket.id, payload: { ...ticket, status: 'CLOSED', assignedTo: ticket.assignedTo } },
      {
        onSuccess: () => toast({ title: 'Ticket cerrado correctamente.', type: 'success' }),
        onError: () => toast({ title: 'No se pudo cerrar el ticket.', type: 'error' }),
      },
    );
  };

  return (
    <>
      <Card className="p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge domain="ticket.category" value={ticket.category} withIcon={false} />
              <StatusBadge domain="ticket.priority" value={ticket.priority} />
              <StatusBadge domain="ticket.status" value={ticket.status} />
            </div>
            <h1 className="break-words text-2xl font-semibold text-text">{ticket.title}</h1>
            <p className="whitespace-pre-line text-sm text-text-muted">{ticket.description}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" aria-hidden="true" /> Editar
            </Button>
            <Button variant="secondary" onClick={handleClose} disabled={updateTicket.isPending}>
              <XCircle className="h-4 w-4" aria-hidden="true" /> Cerrar ticket
            </Button>
            <Button variant="danger" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Eliminar
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-1">
          <h2 className="text-sm font-semibold text-text">Información</h2>
          <DetailList
            className="mt-3"
            items={[
              { label: 'Usuario creador', value: resolveUserName(ticket.userId) },
              { label: 'Administrador asignado', value: resolveUserName(ticket.assignedTo) },
              { label: 'Fecha de creación', value: formatDateTime(ticket.createdAt) },
              { label: 'Última actualización', value: formatDateTime(ticket.updatedAt) },
              { label: 'ID', value: <span className="break-all font-mono text-xs">{ticket.id}</span> },
            ]}
          />
        </Card>

        <Card className="p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-text">Progreso del ticket</h2>
          <div className="mt-6">
            <TicketTimeline status={ticket.status} />
          </div>
        </Card>
      </div>

      <EditTicketModal open={editOpen} ticket={ticket} onClose={() => setEditOpen(false)} />
      <DeleteDialog open={deleteOpen} ticket={ticket} onClose={() => setDeleteOpen(false)} onDeleted={() => navigate('/support')} />
    </>
  );
}

export function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const ticketQuery = useTicketById(id);
  const usersQuery = useUsers();
  const users = useMemo(() => usersQuery.data ?? [], [usersQuery.data]);

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <Button variant="ghost" onClick={() => navigate('/support')} className="h-8 w-fit">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Volver
      </Button>
      <DataBoundary
        view={queryView(ticketQuery)}
        what="el ticket"
        skeleton={<Skeleton className="h-64" />}
        empty={<EmptyState variant="no-data" title="El ticket no existe" action={{ label: 'Volver a Soporte', href: '/support' }} />}
        onRetry={() => void ticketQuery.refetch()}
        className="gap-6"
      >
        {(ticket) => <TicketDetail ticket={ticket} users={users} />}
      </DataBoundary>
    </section>
  );
}
