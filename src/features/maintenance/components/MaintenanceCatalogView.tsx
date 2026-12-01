import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createColumnHelper } from '@tanstack/react-table';
import { Button, DataTable, EmptyState, EntityLink, FormField, Input, Select, StatusBadge } from '@/components/ui';
import { formatDate, formatMoney, formatNumber, formatQuantity, formatWeight } from '@/lib/format';
import { mapView, queryView } from '@/lib/queryView';
import { enumValue, int, text, useUrlDetail, useUrlState } from '@/lib/urlState';
import { maintenanceCatalogService as catalog } from '../services/maintenanceCatalogService';
import type { CatalogLaborRate, CatalogPart, CatalogSupplier, CatalogVehicleModel } from '../types';
import { CatalogPartDrawer } from './CatalogPartDrawer';
import { AssignVehicleModelDialog } from './CatalogWriteDialogs';

const TAB_URL = { catalogTab: enumValue(['parts', 'suppliers', 'rates', 'models'], { default: 'parts' }) };
const PARTS_URL = {
  catalogQ: text(),
  vehicleModelId: int({ default: 0, min: 1 }),
  vmrsSystem: text(),
  lowStock: enumValue(['all', 'true'], { default: 'all' }),
  catalogCursor: text(),
};

const partColumn = createColumnHelper<CatalogPart>();
const partColumns = [
  partColumn.accessor('sku', { header: 'SKU' }),
  partColumn.accessor('description', { header: 'Repuesto' }),
  partColumn.accessor((part) => formatMoney(part.currentPrice?.unitPrice, part.currentPrice?.currency), {
    id: 'price', header: 'Precio con IGV',
    cell: ({ row, getValue }) => (
      <div className="space-y-1">
        <p>{getValue()}</p>
        {row.original.currentPrice ? <StatusBadge domain="maintenance.priceStatus" value={row.original.currentPrice.verificationStatus} size="sm" /> : null}
      </div>
    ),
  }),
  partColumn.accessor((part) => formatQuantity(part.onHand, part.unit), {
    id: 'stock', header: 'Stock',
    cell: ({ row, getValue }) => <>{getValue()}{row.original.lowStock ? <p className="text-xs text-status-warning-fg">Stock bajo</p> : null}</>,
  }),
];

const supplierColumn = createColumnHelper<CatalogSupplier>();
const supplierColumns = [
  supplierColumn.accessor('legalName', { header: 'Proveedor' }),
  supplierColumn.accessor('taxId', { header: 'RUC' }),
  supplierColumn.accessor('district', { header: 'Distrito' }),
  supplierColumn.accessor((supplier) => supplier.email ?? supplier.phone ?? '—', { id: 'contact', header: 'Contacto' }),
  supplierColumn.accessor((supplier) => supplier.active ? 'Activo' : 'Inactivo', { id: 'status', header: 'Estado' }),
];

const rateColumn = createColumnHelper<CatalogLaborRate>();
const rateColumns = [
  rateColumn.accessor('code', { header: 'Código' }),
  rateColumn.accessor('description', { header: 'Tarifa' }),
  rateColumn.accessor((rate) => formatMoney(rate.hourlyPrice, rate.currency), { id: 'price', header: 'Precio por hora con IGV' }),
  rateColumn.accessor((rate) => formatDate(rate.validFrom), { id: 'from', header: 'Inicio de vigencia' }),
  rateColumn.accessor((rate) => rate.validTo ? formatDate(rate.validTo) : 'Sin fecha de fin', { id: 'to', header: 'Fin de vigencia' }),
  rateColumn.accessor('verificationStatus', {
    header: 'Verificación',
    cell: ({ getValue }) => <StatusBadge domain="maintenance.priceStatus" value={getValue()} size="sm" />,
  }),
];

const modelColumn = createColumnHelper<CatalogVehicleModel>();

const TAB_LABELS = {
  parts: 'Repuestos',
  suppliers: 'Proveedores',
  rates: 'Tarifas',
  models: 'Modelos',
} as const;

export function MaintenanceCatalogView() {
  const [{ catalogTab }, setTab] = useUrlState(TAB_URL);

  return (
    <section aria-labelledby="maintenance-catalog-title" className="space-y-4">
      <h2 id="maintenance-catalog-title" className="sr-only">Catálogo de mantenimiento</h2>
      <div role="tablist" aria-label="Secciones del catálogo" className="flex flex-wrap gap-2">
        {(Object.keys(TAB_LABELS) as (keyof typeof TAB_LABELS)[]).map((tab) => (
          <Button key={tab} variant={catalogTab === tab ? 'primary' : 'secondary'} role="tab"
            aria-selected={catalogTab === tab} onClick={() => setTab({ catalogTab: tab })}>
            {TAB_LABELS[tab]}
          </Button>
        ))}
      </div>
      {catalogTab === 'parts' ? <CatalogParts /> : null}
      {catalogTab === 'suppliers' ? <CatalogSuppliers /> : null}
      {catalogTab === 'rates' ? <CatalogRates /> : null}
      {catalogTab === 'models' ? <CatalogModels /> : null}
    </section>
  );
}

function CatalogParts() {
  const [filters, setFilters] = useUrlState(PARTS_URL);
  const partDetail = useUrlDetail('partId');
  const partId = partDetail.id && /^\d+$/.test(partDetail.id) ? Number(partDetail.id) : 0;
  const showPart = Number.isSafeInteger(partId) && partId > 0;
  const models = useQuery({ queryKey: ['maintenance-catalog', 'models'], queryFn: catalog.vehicleModels });
  const vmrs = useQuery({ queryKey: ['maintenance-catalog', 'vmrs'], queryFn: catalog.vmrs });
  const parts = useQuery({
    queryKey: ['maintenance-catalog', 'parts', filters],
    queryFn: () => catalog.parts({
      vehicleModelId: filters.vehicleModelId || undefined,
      vmrsSystem: filters.vmrsSystem || undefined,
      q: filters.catalogQ.trim() || undefined,
      lowStock: filters.lowStock === 'true' || undefined,
      cursor: filters.catalogCursor || undefined,
      limit: 50,
    }),
  });

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <FormField label="Busca por SKU o descripción">
          {(field) => <Input {...field} type="search" value={filters.catalogQ}
            onChange={(event) => setFilters({ catalogQ: event.target.value, catalogCursor: '' })} />}
        </FormField>
        <FormField label="Modelo" help={models.isError ? 'No se pudieron cargar los modelos.' : undefined}>
          {(field) => <Select {...field} value={filters.vehicleModelId} disabled={models.isPending || models.isError}
            onChange={(event) => setFilters({ vehicleModelId: Number(event.target.value), catalogCursor: '' })}>
            <option value={0}>Todos los modelos</option>
            {(models.data ?? []).map((model) => <option key={model.id} value={model.id}>{model.brand + ' ' + model.model}</option>)}
          </Select>}
        </FormField>
        <FormField label="Sistema VMRS" help={vmrs.isError ? 'No se pudieron cargar los sistemas.' : undefined}>
          {(field) => <Select {...field} value={filters.vmrsSystem} disabled={vmrs.isPending || vmrs.isError}
            onChange={(event) => setFilters({ vmrsSystem: event.target.value, catalogCursor: '' })}>
            <option value="">Todos los sistemas</option>
            {(vmrs.data ?? []).map((system) => <option key={system.code} value={system.code}>{system.name}</option>)}
          </Select>}
        </FormField>
        <FormField label="Stock">
          {(field) => <Select {...field} value={filters.lowStock} onChange={(event) => setFilters({
            lowStock: event.target.value === 'true' ? 'true' : 'all', catalogCursor: '',
          })}>
            <option value="all">Todos los saldos</option>
            <option value="true">Stock bajo</option>
          </Select>}
        </FormField>
      </div>

      <DataTable caption="Repuestos del catálogo" what="los repuestos" columns={partColumns}
        view={mapView(queryView(parts), (page) => page.items)}
        getRowId={(part) => String(part.id)} rowLabel={(part) => 'Abrir ' + part.sku}
        selectedRowId={partDetail.id} onRowOpen={(part) => partDetail.open(String(part.id))}
        empty={<EmptyState variant="filtered" title="Sin repuestos para estos filtros" />}
        onRetry={() => void parts.refetch()} />
      {filters.catalogCursor || parts.data?.nextCursor ? (
        <nav aria-label="Páginas de repuestos" className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={!filters.catalogCursor || parts.isFetching}
            onClick={() => setFilters({ catalogCursor: '' })}>Primera página</Button>
          <Button variant="secondary" disabled={!parts.data?.nextCursor || parts.isFetching}
            onClick={() => setFilters({ catalogCursor: parts.data?.nextCursor ?? '' })}>Siguiente página</Button>
        </nav>
      ) : null}
      {showPart ? <CatalogPartDrawer key={partId} partId={partId} onClose={partDetail.close} /> : null}
    </>
  );
}

function CatalogSuppliers() {
  const suppliers = useQuery({ queryKey: ['maintenance-catalog', 'suppliers'], queryFn: catalog.suppliers });
  return <DataTable caption="Proveedores del catálogo" what="los proveedores" columns={supplierColumns}
    view={queryView(suppliers)} getRowId={(supplier) => String(supplier.id)}
    empty={<EmptyState variant="no-data" title="Sin proveedores registrados" />}
    onRetry={() => void suppliers.refetch()} />;
}

function CatalogRates() {
  const rates = useQuery({ queryKey: ['maintenance-catalog', 'labor-rates'], queryFn: catalog.laborRates });
  return <DataTable caption="Tarifas de mano de obra" what="las tarifas" columns={rateColumns}
    view={queryView(rates)} getRowId={(rate) => String(rate.id)}
    empty={<EmptyState variant="no-data" title="Sin tarifas registradas" />}
    onRetry={() => void rates.refetch()} />;
}

function CatalogModels() {
  const models = useQuery({ queryKey: ['maintenance-catalog', 'models'], queryFn: catalog.vehicleModels });
  const [selected, setSelected] = useState<CatalogVehicleModel | null>(null);
  const columns = [
    modelColumn.accessor('code', { header: 'Código' }),
    modelColumn.accessor((model) => model.brand + ' ' + model.model, { id: 'model', header: 'Modelo' }),
    modelColumn.accessor((model) => formatWeight(model.capacityKgRef), { id: 'capacity', header: 'Capacidad de referencia' }),
    modelColumn.accessor('vehicleIds', {
      header: 'Vehículos asignados',
      cell: ({ getValue }) => <div className="flex flex-wrap gap-x-2 gap-y-1">
        {getValue().length ? getValue().map((id) => <EntityLink key={id} kind="vehicle" id={id} />)
          : <span className="text-text-muted">{formatNumber(0)} vehículos</span>}
      </div>,
    }),
    modelColumn.display({
      id: 'assign', header: 'Acción',
      cell: ({ row }) => <Button variant="secondary" onClick={() => setSelected(row.original)}>Asignar modelo</Button>,
    }),
  ];
  return (
    <>
      <DataTable caption="Modelos del catálogo" what="los modelos" columns={columns}
        view={queryView(models)} getRowId={(model) => String(model.id)}
        empty={<EmptyState variant="no-data" title="Sin modelos registrados" />}
        onRetry={() => void models.refetch()} />
      {selected ? <AssignVehicleModelDialog model={selected} onClose={() => setSelected(null)} /> : null}
    </>
  );
}
