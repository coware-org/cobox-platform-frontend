import { useState } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { Button, DataTable, EmptyState, EntityLink, PageHeader, StatusBadge } from '@/components/ui';
import { UrlSearchInput } from '@/components/ui/url-search-input';
import { resolveEntityName, searchKey, type EntityNameResult } from '@/lib/domain/entities';
import { statusSpec } from '@/lib/domain/statuses';
import { useUsersDirectory } from '@/lib/domain/useEntityName';
import { mapView, queryView } from '@/lib/queryView';
import { int, isFleetId, sort, text, useUrlDetail, useUrlState } from '@/lib/urlState';
import { DriverDrawer } from '../components';
import { CreateDriverInvitationDialog } from '../components/CreateDriverInvitationDialog';
import { useDrivers } from '../hooks';
import type { Driver } from '../types';

const DRIVERS_URL = {
  q: text(),
  sort: sort(['name', 'licence', 'status']),
  page: int({ default: 1, min: 1 }),
  size: int({ default: 12, min: 1, max: 100 }),
};
const PAGE_SIZES = [12, 24, 48] as const;

type DriverRow = Driver & { identity: EntityNameResult };
const column = createColumnHelper<DriverRow>();

function driverColumns(openDetail: (id: string) => void) {
  return [
    column.accessor((driver) => driver.identity.name, {
      id: 'name',
      header: 'Conductor',
      cell: ({ row }) => (
        <div className="wrap-anywhere">
          <EntityLink kind="driver" id={row.original.id} label={row.original.identity.name} onOpen={openDetail} />
          {row.original.identity.secondary ? (
            <span className="block text-xs text-text-muted">{row.original.identity.secondary}</span>
          ) : null}
        </div>
      ),
      meta: { grow: true, minWidth: '10rem' },
    }),
    column.accessor((driver) => driver.licenceNumber || undefined, {
      id: 'licence',
      header: 'Licencia',
      cell: ({ getValue }) => <span className="wrap-anywhere">{getValue() ?? '—'}</span>,
      sortUndefined: 'last',
      meta: { minWidth: '7rem' },
    }),
    column.accessor((driver) => statusSpec('driver.status', driver.status).order, {
      id: 'status',
      header: 'Estado',
      cell: ({ row }) => (
        <div className="flex flex-wrap items-center gap-1">
          <StatusBadge domain="driver.status" value={row.original.status} size="sm" />
          {row.original.accountStatus === 'PENDING_ACTIVATION' ? (
            <StatusBadge domain="driver.account" value={row.original.accountStatus} size="sm" />
          ) : null}
        </div>
      ),
      meta: { minWidth: '8rem' },
    }),
    column.display({
      id: 'routes',
      header: 'Rutas asignadas',
      cell: () => (
        <>
          —
          <span className="block text-xs text-text-muted">Sin total en esta lista</span>
        </>
      ),
      meta: { minWidth: '8rem' },
    }),
  ];
}

export function DriversPage() {
  const [inviting, setInviting] = useState(false);
  const [filters, setFilters] = useUrlState(DRIVERS_URL);
  const detail = useUrlDetail('driverId');
  const driverId = isFleetId(detail.id) ? detail.id : null;
  const driversQuery = useDrivers({ watchActivation: true });
  const users = useUsersDirectory(Boolean(driversQuery.data?.length || driverId)).data;
  const term = searchKey(filters.q);
  const view = mapView(queryView(driversQuery), (drivers) => drivers
    .map((driver) => ({ ...driver, identity: resolveEntityName('driver', driver.id, { drivers: [driver], users }) }))
    .filter(({ id, licenceNumber, identity }) =>
      !term || [identity.name, identity.secondary ?? '', id, licenceNumber].some((field) => searchKey(field).includes(term)),
    ));

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Conductores"
        description="Invita conductores y revisa sus licencias y rutas asignadas"
        actions={<Button onClick={() => setInviting(true)}>Invitar conductor</Button>}
      />

      <UrlSearchInput
        label="Buscar conductores"
        placeholder="Buscar por nombre, correo o licencia"
        value={filters.q}
        onSearch={(q) => setFilters({ q })}
        className="w-full sm:w-80"
      />

      <DataTable
        caption="Conductores"
        what="los conductores"
        view={view}
        columns={driverColumns(detail.open)}
        getRowId={(driver) => driver.id}
        sort={{ value: filters.sort, onChange: (next) => setFilters({ sort: next }) }}
        pagination={{
          mode: 'client', pageIndex: filters.page - 1, pageSize: filters.size, pageSizeOptions: PAGE_SIZES,
          onChange: ({ pageIndex, pageSize }) => setFilters({ page: pageIndex + 1, size: pageSize }),
        }}
        onRowOpen={(driver) => detail.open(driver.id)}
        rowLabel={(driver) => `Abrir ${driver.identity.name}`}
        selectedRowId={driverId}
        empty={filters.q ? (
          <EmptyState variant="filtered" action={{ onClick: () => setFilters({ q: '' }) }} />
        ) : <EmptyState variant="no-data" title="Sin conductores registrados" />}
        onRetry={() => void driversQuery.refetch()}
        density="compact"
      />

      {driverId ? <DriverDrawer key={driverId} driverId={driverId} users={users} onClose={detail.close} /> : null}
      {inviting ? (
        <CreateDriverInvitationDialog
          onClose={() => setInviting(false)}
          onInvited={(id) => { setInviting(false); detail.open(id); }}
        />
      ) : null}
    </section>
  );
}
