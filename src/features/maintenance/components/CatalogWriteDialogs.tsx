import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Dialog, EntitySelect, FormField, Input, Select, useToast } from '@/components/ui';
import { apiErrorMessage } from '@/lib/errors';
import { formatQuantity } from '@/lib/format';
import { maintenanceCatalogService as catalog } from '../services/maintenanceCatalogService';
import type { CatalogPart, CatalogVehicleModel, VehicleModelMatch } from '../types';

type Props = { onClose: () => void };

function CatalogForm({ title, pending, submitLabel, onClose, onSubmit, children, invalid }: Props & {
  title: string;
  submitLabel: string;
  pending: boolean;
  invalid: boolean;
  onSubmit: () => void;
  children: ReactNode;
}) {
  const formId = useId();
  const close = () => { if (!pending) onClose(); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!invalid && !pending) onSubmit();
  };
  return (
    <Dialog open title={title} onClose={close} size="sm"
      footer={<>
        <Button variant="secondary" onClick={close} disabled={pending}>Cancelar</Button>
        <Button type="submit" form={formId} disabled={pending || invalid}>{submitLabel}</Button>
      </>}>
      <form id={formId} onSubmit={submit} className="space-y-4">{children}</form>
    </Dialog>
  );
}

export function StockReceiptDialog({ part, onClose }: Props & { part: CatalogPart }) {
  const [quantity, setQuantity] = useState('1');
  const [documentRef, setDocumentRef] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const whole = part.unit === 'EA' || part.unit === 'SET' || part.unit === 'KIT';
  const suppliers = useQuery({ queryKey: ['maintenance-catalog', 'suppliers'], queryFn: catalog.suppliers });
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const receipt = useMutation({
    mutationFn: () => catalog.receiveStock(part.id, {
      quantity: Number(quantity),
      documentRef: documentRef.trim(),
      supplierId: supplierId ? Number(supplierId) : undefined,
    }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['maintenance-catalog'] });
      toast({ type: 'success', title: 'Recepción registrada' });
      onClose();
    },
    onError: (error) => toast({ type: 'error', title: apiErrorMessage(error, 'No se pudo registrar la recepción') }),
  });
  return (
    <CatalogForm title="Registrar recepción" pending={receipt.isPending} invalid={!documentRef.trim()}
      submitLabel="Registrar recepción" onClose={onClose} onSubmit={() => receipt.mutate()}>
      <p className="text-sm text-text">{part.description}</p>
      <FormField label={'Cantidad · ' + formatQuantity(1, part.unit)} required>
        {(field) => <Input {...field} type="number" required min={whole ? 1 : 0.001} step={whole ? 1 : 0.001}
          value={quantity} onChange={(event) => setQuantity(event.target.value)} disabled={receipt.isPending} />}
      </FormField>
      <FormField label="Guía o comprobante" required>
        {(field) => <Input {...field} required maxLength={60} value={documentRef}
          onChange={(event) => setDocumentRef(event.target.value)} disabled={receipt.isPending} />}
      </FormField>
      <FormField label="Proveedor" help={suppliers.isError ? 'No se pudo cargar la lista de proveedores.' : undefined}>
        {(field) => <Select {...field} value={supplierId} onChange={(event) => setSupplierId(event.target.value)}
          disabled={receipt.isPending || !suppliers.data}>
          <option value="">Sin proveedor</option>
          {(suppliers.data ?? []).filter((supplier) => supplier.active).map((supplier) => (
            <option key={supplier.id} value={supplier.id}>{supplier.legalName}</option>
          ))}
        </Select>}
      </FormField>
    </CatalogForm>
  );
}

export function AssignVehicleModelDialog({ model, onClose }: Props & { model: CatalogVehicleModel }) {
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [matchType, setMatchType] = useState<VehicleModelMatch>('EXACT');
  const [note, setNote] = useState('');
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const assignment = useMutation({
    mutationFn: () => catalog.assignVehicleModel(Number(vehicleId), {
      vehicleModelId: model.id, matchType, note: note.trim() || undefined,
    }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['maintenance-catalog'] });
      void queryClient.invalidateQueries({ queryKey: ['maintenance-vehicle-plans'] });
      toast({ type: 'success', title: 'Modelo asignado' });
      onClose();
    },
    onError: (error) => toast({ type: 'error', title: apiErrorMessage(error, 'No se pudo asignar el modelo') }),
  });
  return (
    <CatalogForm title="Asignar modelo al vehículo" pending={assignment.isPending} invalid={!vehicleId}
      submitLabel="Asignar modelo" onClose={onClose} onSubmit={() => assignment.mutate()}>
      <p className="text-sm text-text">{model.code + ' · ' + model.brand + ' ' + model.model}</p>
      <FormField label="Vehículo" required>
        {(field) => <EntitySelect {...field} kind="vehicle" value={vehicleId} onChange={setVehicleId} disabled={assignment.isPending} />}
      </FormField>
      <FormField label="Coincidencia" required>
        {(field) => <Select {...field} value={matchType} onChange={(event) => setMatchType(event.target.value as VehicleModelMatch)}
          disabled={assignment.isPending}>
          <option value="EXACT">Exacta</option>
          <option value="EQUIVALENT">Equivalente</option>
        </Select>}
      </FormField>
      <FormField label="Nota">
        {(field) => <Input {...field} maxLength={200} value={note} onChange={(event) => setNote(event.target.value)}
          disabled={assignment.isPending} />}
      </FormField>
    </CatalogForm>
  );
}
