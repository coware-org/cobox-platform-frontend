import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Button, DataBoundary, EmptyState, KpiCard, KpiGrid, PageHeader, Skeleton } from '@/components/ui';
import { formatNumber } from '@/lib/format';
import { mapView, measuredFrom, queryView } from '@/lib/queryView';
import { useTickets, useUsers } from '../hooks';
import { CreateTicketModal, DeleteDialog, EditTicketModal, FilterDropdown, SearchBar, TicketTable } from '../components';
import { filterCategoryOptions, filterPriorityOptions, filterStatusOptions } from '../constants';
import type { Ticket, TicketCategory, TicketPriority, TicketStatus } from '../types';

type Filters = { search: string; status: TicketStatus | 'ALL'; priority: TicketPriority | 'ALL'; category: TicketCategory | 'ALL' };

const NO_FILTERS: Filters = { search: '', status: 'ALL', priority: 'ALL', category: 'ALL' };

function matches(ticket: Ticket, { search, status, priority, category }: Filters): boolean {
  const normalized = search.trim().toLowerCase();
  const matchesSearch =
    !normalized ||
    ticket.title.toLowerCase().includes(normalized) ||
    String(ticket.id).toLowerCase().includes(normalized) ||
    (ticket.assignedTo ?? '').toLowerCase().includes(normalized);
  return matchesSearch
    && (status === 'ALL' || ticket.status === status)
    && (priority === 'ALL' || ticket.priority === priority)
    && (category === 'ALL' || ticket.category === category);
}

const count = (tickets: Ticket[], test: (ticket: Ticket) => boolean) => tickets.filter(test).length;

export function SupportPage() {
  const navigate = useNavigate();
  const ticketsQuery = useTickets();
  const usersQuery = useUsers();
  const users = useMemo(() => usersQuery.data ?? [], [usersQuery.data]);

  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const setFilter = <K extends keyof Filters>(key: K) => (value: Filters[K]) => setFilters((current) => ({ ...current, [key]: value }));
  const filtered = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);

  const [createOpen, setCreateOpen] = useState(false);
  const [editTicket, setEditTicket] = useState<Ticket | null>(null);
  const [deleteTicket, setDeleteTicket] = useState<Ticket | null>(null);

  // Sin respuesta del servicio, los KPI dicen "No disponible": nunca un 0 que no se midió (U02).
  const view = queryView(ticketsQuery);
  const list = mapView(view, (tickets) => tickets.filter((ticket) => matches(ticket, filters)));
  const shown = list.status === 'ok' || list.status === 'empty' ? list.data.length : null;

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Soporte técnico"
        description="Tickets de soporte de la plataforma."
        actions={(
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nuevo ticket
          </Button>
        )}
      />

      <KpiGrid>
        <KpiCard id="total" title="Total de tickets" value={measuredFrom(view, (tickets) => tickets.length)} />
        <KpiCard id="open" title="Abiertos" tone="warning" value={measuredFrom(view, (tickets) => count(tickets, (t) => t.status === 'OPEN'))} />
        <KpiCard id="in-progress" title="En curso" tone="info" value={measuredFrom(view, (tickets) => count(tickets, (t) => t.status === 'IN_PROGRESS'))} />
        <KpiCard
          id="critical"
          title="Prioridad crítica"
          tone={(n) => (n > 0 ? 'critical' : 'neutral')}
          value={measuredFrom(view, (tickets) => count(tickets, (t) => t.priority === 'CRITICAL'))}
        />
      </KpiGrid>

      <div className="rounded-lg border border-border bg-surface p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="min-w-0 flex-1">
            <SearchBar value={filters.search} onChange={setFilter('search')} />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:flex md:items-center">
            <FilterDropdown label="Estado" value={filters.status} onChange={setFilter('status')} options={filterStatusOptions} className="md:w-40" />
            <FilterDropdown label="Prioridad" value={filters.priority} onChange={setFilter('priority')} options={filterPriorityOptions} className="md:w-40" />
            <FilterDropdown label="Categoría" value={filters.category} onChange={setFilter('category')} options={filterCategoryOptions} className="md:w-48" />
          </div>
          {shown !== null ? (
            <p className="text-sm text-text-muted md:ml-4 md:w-44 md:text-right" aria-live="polite">
              <span className="font-semibold text-text">{formatNumber(shown)}</span>{' '}
              {shown === 1 ? 'ticket encontrado' : 'tickets encontrados'}
            </p>
          ) : null}
        </div>
      </div>

      <DataBoundary
        view={list}
        what="los tickets"
        skeleton={<Skeleton className="h-72" />}
        empty={filtered ? (
          <EmptyState variant="filtered" action={{ onClick: () => setFilters(NO_FILTERS) }} />
        ) : (
          <EmptyState
            variant="no-data"
            title="Todavía no hay tickets"
            description="Crea uno cuando algo de la plataforma no funcione como esperas."
            action={{ label: 'Crear ticket', onClick: () => setCreateOpen(true) }}
          />
        )}
        onRetry={() => void ticketsQuery.refetch()}
      >
        {(tickets) => (
          <TicketTable
            tickets={tickets}
            users={users}
            onView={(ticket) => navigate(`/support/${ticket.id}`)}
            onEdit={setEditTicket}
            onDelete={setDeleteTicket}
          />
        )}
      </DataBoundary>

      <CreateTicketModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <EditTicketModal open={Boolean(editTicket)} ticket={editTicket} onClose={() => setEditTicket(null)} />
      <DeleteDialog open={Boolean(deleteTicket)} ticket={deleteTicket} onClose={() => setDeleteTicket(null)} />
    </section>
  );
}
