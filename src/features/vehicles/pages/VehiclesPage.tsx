import { useState } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import {
  Button, DataTable, EmptyState, EntityLink, KpiCard, KpiGrid, PageHeader, Select, StatusBadge, useToast,
} from '@/components/ui';
import { UrlSearchInput } from '@/components/ui/url-search-input';
import { searchKey } from '@/lib/domain/entities';
import { statusSpec } from '@/lib/domain/statuses';
import { formatWeight } from '@/lib/format';
import { mapView, measuredFrom, queryView } from '@/lib/queryView';
import { enumValue, int, isFleetId, sort, text, useUrlDetail, useUrlState } from '@/lib/urlState';
import { apiErrorMessage } from '@/utils/apiError';
import { CreateVehicleDialog, UpdateVehicleStatusDialog, VehicleDrawer } from '../components';
import { useCreateVehicle, useUpdateVehicleStatus, useVehicles } from '../hooks';
import { operationalCapacity, vehicleCounts, vehicleName } from '../model/vehicleList';
import type { CreateVehiclePayload, UpdateVehicleStatusPayload, Vehicle } from '../types';

const STATUS_FILTERS = ['all', 'OPERATIONAL', 'ON_ROUTE', 'IN_MAINTENANCE', 'OUT_OF_SERVICE'] as const;
const VEHICLES_URL = {
  q: text(),
  status: enumValue(STATUS_FILTERS, { default: 'all' }),
  sort: sort(['plate', 'capacityKg', 'status']),
  page: int({ default: 1, min: 1 }),
  size: int({ default: 20, min: 1, max: 100 }),
};
const PAGE_SIZES = [10, 20, 50] as const;
const column = createColumnHelper<Vehicle>();

function vehicleColumns(openDetail: (id: string) => void, openStatus: (vehicle: Vehicle) => void) {
  return [
    column.accessor((vehicle) => vehicleName(vehicle).name, {
      id: 'plate',
      header: 'Placa',
      cell: ({ row }) => (
        <EntityLink kind="vehicle" id={row.original.id} showSecondary onOpen={openDetail} className="block wrap-anywhere" />
      ),
      meta: { grow: true, minWidth: '8rem' },
    }),
    column.accessor((vehicle) => vehicle.capacityKg ?? undefined, {
      id: 'capacityKg',
      header: 'Capacidad',
      cell: ({ getValue }) => <span className="whitespace-nowrap tabular-nums">{formatWeight(getValue())}</span>,
      sortingFn: 'basic',
      sortUndefined: 'last',
      meta: { align: 'end', minWidth: '6rem' },
    }),
    column.accessor((vehicle) => statusSpec('vehicle.status', vehicle.status).order, {
      id: 'status',
      header: 'Estado',
      cell: ({ row }) => <StatusBadge domain="vehicle.status" value={row.original.status} size="sm" />,
      meta: { minWidth: '8rem' },
    }),
    column.display({
      id: 'actions',
      cell: ({ row }) => (
        <Button
          variant="secondary"
          aria-label={`Cambiar estado de ${vehicleName(row.original).name}`}
          disabled={row.original.status === 'ON_ROUTE'}
          onClick={(event) => {
            event.stopPropagation();
            openStatus(row.original);
          }}
        >
          Estado
        </Button>
      ),
      meta: { label: 'Acciones', align: 'end', minWidth: '5rem' },
    }),
  ];
}

export function VehiclesPage() {
  const [filters, setFilters] = useUrlState(VEHICLES_URL);
  const detail = useUrlDetail('vehicleId');
  const vehicleId = isFleetId(detail.id) ? detail.id : null;
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [statusVehicle, setStatusVehicle] = useState<Vehicle | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<UpdateVehicleStatusPayload['vehicleStatus'] | ''>('');

  const vehiclesQuery = useVehicles();
  const createVehicle = useCreateVehicle();
  const updateVehicleStatus = useUpdateVehicleStatus();
  const { toast } = useToast();

  const view = queryView(vehiclesQuery);
  const term = searchKey(filters.q);
  const rowsView = mapView(view, (vehicles) => vehicles.filter((vehicle) => {
    const matchesStatus = filters.status === 'all' || vehicle.status === filters.status;
    const { name, secondary } = vehicleName(vehicle);
    return matchesStatus && (!term || [name, secondary ?? '', vehicle.id].some((field) => searchKey(field).includes(term)));
  }));
  const counts = mapView(view, vehicleCounts);

  const closeStatusDialog = () => {
    setStatusVehicle(null);
    setSelectedStatus('');
  };

  const openStatusDialog = (vehicle: Vehicle) => {
    setStatusVehicle(vehicle);
    setSelectedStatus(vehicle.status === 'ON_ROUTE' ? '' : vehicle.status ?? '');
  };

  const handleCreateVehicle = (payload: CreateVehiclePayload) => {
    createVehicle.mutate(payload, {
      onSuccess: () => {
        setIsCreateOpen(false);
        toast({ title: 'Vehículo creado correctamente', type: 'success' });
      },
      onError: (error) => toast({ title: apiErrorMessage(error, 'No se pudo crear el vehículo'), type: 'error' }),
    });
  };

  const handleUpdateStatus = () => {
    if (!statusVehicle || !selectedStatus) return;
    updateVehicleStatus.mutate(
      { vehicleId: statusVehicle.id, payload: { vehicleStatus: selectedStatus } },
      {
        onSuccess: () => {
          closeStatusDialog();
          toast({ title: 'Estado actualizado correctamente', type: 'success' });
        },
        onError: (error) => toast({ title: apiErrorMessage(error, 'No se pudo actualizar el estado'), type: 'error' }),
      },
    );
  };

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Vehículos"
        description="Administra las unidades, la capacidad y la disponibilidad de tu flota"
        actions={
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Crear vehículo
          </Button>
        }
      />

      <KpiGrid>
        <KpiCard id="total" title="Total" value={measuredFrom(counts, (data) => data.total)} />
        <KpiCard id="operational" title="Operativos" value={measuredFrom(counts, (data) => data.operational)} />
        <KpiCard id="on-route" title="En ruta" value={measuredFrom(counts, (data) => data.onRoute)} tone="info" />
        <KpiCard id="unavailable" title="No disponibles" value={measuredFrom(counts, (data) => data.unavailable)} tone="warning" />
        <KpiCard id="operational-capacity" title="Capacidad operativa" value={operationalCapacity(counts)} format={formatWeight} />
      </KpiGrid>

      <div className="flex flex-wrap gap-3">
        <UrlSearchInput
          label="Buscar vehículos"
          placeholder="Buscar por placa, marca o modelo"
          value={filters.q}
          onSearch={(q) => setFilters({ q })}
          className="w-full sm:w-80"
        />
        <Select
          aria-label="Filtrar vehículos por estado"
          value={filters.status}
          onChange={(event) => setFilters({ status: event.target.value as typeof filters.status })}
          className="w-full sm:w-auto"
        >
          {STATUS_FILTERS.map((status) => (
            <option key={status} value={status}>
              {status === 'all' ? 'Todos los estados' : statusSpec('vehicle.status', status).label}
            </option>
          ))}
        </Select>
      </div>

      <DataTable
        caption="Vehículos"
        what="los vehículos"
        view={rowsView}
        columns={vehicleColumns(detail.open, openStatusDialog)}
        getRowId={(vehicle) => vehicle.id}
        sort={{ value: filters.sort, onChange: (next) => setFilters({ sort: next }) }}
        pagination={{
          mode: 'client', pageIndex: filters.page - 1, pageSize: filters.size, pageSizeOptions: PAGE_SIZES,
          onChange: ({ pageIndex, pageSize }) => setFilters({ page: pageIndex + 1, size: pageSize }),
        }}
        onRowOpen={(vehicle) => detail.open(vehicle.id)}
        rowLabel={(vehicle) => `Abrir ${vehicleName(vehicle).name}`}
        selectedRowId={vehicleId}
        empty={filters.q || filters.status !== 'all' ? (
          <EmptyState variant="filtered" action={{ onClick: () => setFilters({ q: '', status: 'all' }) }} />
        ) : <EmptyState variant="no-data" title="Sin vehículos registrados" />}
        onRetry={() => void vehiclesQuery.refetch()}
        density="compact"
      />

      {vehicleId ? <VehicleDrawer key={vehicleId} vehicleId={vehicleId} onClose={detail.close} onChangeStatus={openStatusDialog} /> : null}

      <CreateVehicleDialog
        open={isCreateOpen}
        isSubmitting={createVehicle.isPending}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleCreateVehicle}
      />
      <UpdateVehicleStatusDialog
        open={Boolean(statusVehicle)}
        vehicle={statusVehicle}
        selectedStatus={selectedStatus}
        isSubmitting={updateVehicleStatus.isPending}
        onSelectedStatusChange={setSelectedStatus}
        onClose={closeStatusDialog}
        onSubmit={handleUpdateStatus}
      />
    </section>
  );
}
