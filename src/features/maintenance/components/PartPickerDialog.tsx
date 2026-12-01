import { useId, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, DataBoundary, Dialog, EmptyState, FormField, Input, Select, Skeleton } from '@/components/ui';
import { formatMoney, formatQuantity } from '@/lib/format';
import { queryView } from '@/lib/queryView';
import { maintenanceCatalogService } from '../services/maintenanceCatalogService';
import type { AddPartLinePayload, CatalogPart } from '../types';

type Props = {
  vehicleId: number;
  pending: boolean;
  onClose: () => void;
  onSave: (payload: AddPartLinePayload) => void;
};

const wholeUnits = new Set(['EA', 'SET', 'KIT']);

function optionLabel(part: CatalogPart) {
  const price = part.currentPrice;
  const compatibility = part.compatibility === 'INCOMPATIBLE' ? 'Incompatible'
    : part.compatibility === 'UNKNOWN' ? 'Compatibilidad por confirmar' : 'Compatible';
  return [
    part.sku, part.description, formatMoney(price?.unitPrice, price?.currency),
    'Stock ' + formatQuantity(part.onHand, part.unit), compatibility,
    ...(price?.verificationStatus === 'SIMULADO' ? ['Precio simulado'] : []),
  ].join(' · ');
}

export function PartPickerDialog({ vehicleId, pending, onClose, onSave }: Props) {
  const formId = useId();
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const catalog = useQuery({
    queryKey: ['maintenance-catalog', 'parts', vehicleId, search.trim()],
    queryFn: () => maintenanceCatalogService.parts({ vehicleId, q: search.trim() || undefined, limit: 50 }),
  });
  const selected = catalog.data?.items.find((part) => String(part.id) === selectedId);
  const selectionValid = !!selected && selected.active && !!selected.currentPrice
    && selected.compatibility !== 'INCOMPATIBLE' && selected.currentPrice.verificationStatus !== 'PENDIENTE';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (selected && selectionValid && !pending) onSave({ partId: selected.id, quantity: Number(quantity) });
  };

  return (
    <Dialog open title="Añadir repuesto" onClose={onClose} size="lg" footer={
      <>
        <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>Cancelar</Button>
        <Button type="submit" form={formId} disabled={pending || !selectionValid}>Añadir repuesto</Button>
      </>
    }>
      <form id={formId} onSubmit={submit} className="space-y-4">
        <FormField label="Busca por SKU o descripción">
          {(field) => <Input {...field} type="search" value={search} disabled={pending}
            onChange={(event) => { setSearch(event.target.value); setSelectedId(''); }} />}
        </FormField>
        <DataBoundary view={queryView(catalog, { isEmpty: (page) => page.items.length === 0 })} what="los repuestos"
          skeleton={<Skeleton className="h-32 w-full" />}
          empty={<EmptyState variant="filtered" title="Sin repuestos para esta búsqueda" />}
          onRetry={() => void catalog.refetch()}>
          {(page) => (
            <FormField label="Repuestos del catálogo" required>
              {(field) => <Select {...field} size={6} value={selectedId} disabled={pending} className="h-auto w-full"
                onChange={(event) => setSelectedId(event.target.value)}>
                {page.items.map((part) => <option key={part.id} value={part.id}
                  disabled={!part.active || part.compatibility === 'INCOMPATIBLE' || !part.currentPrice || part.currentPrice.verificationStatus === 'PENDIENTE'}>
                  {optionLabel(part)}
                </option>)}
              </Select>}
            </FormField>
          )}
        </DataBoundary>
        {selected ? (
          <FormField label={'Cantidad · ' + formatQuantity(1, selected.unit)} required>
            {(field) => <Input {...field} type="number" required value={quantity} disabled={pending}
              min={wholeUnits.has(selected.unit) ? 1 : 0.001} step={wholeUnits.has(selected.unit) ? 1 : 0.001}
              onChange={(event) => setQuantity(event.target.value)} />}
          </FormField>
        ) : null}
      </form>
    </Dialog>
  );
}
