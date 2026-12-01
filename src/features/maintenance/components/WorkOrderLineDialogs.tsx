import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, DataBoundary, Dialog, EmptyState, EntitySelect, FormField, Input, Select, Skeleton } from '@/components/ui';
import { formatMoney } from '@/lib/format';
import { queryView } from '@/lib/queryView';
import { maintenanceCatalogService } from '../services/maintenanceCatalogService';
import type { AddLaborLinePayload, AddOtherChargePayload, MaintenanceOrder, ReceivePartLinePayload } from '../types';

type FrameProps = {
  title: string;
  submitLabel?: string;
  pending: boolean;
  invalid?: boolean;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
};

function LineForm({ title, submitLabel = 'Añadir', pending, invalid, onClose, onSubmit, children }: FrameProps) {
  const formId = useId();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!pending && !invalid) onSubmit();
  };
  return (
    <Dialog open title={title} size="md" onClose={onClose} footer={
      <>
        <Button variant="secondary" onClick={onClose} disabled={pending}>Cancelar</Button>
        <Button type="submit" form={formId} disabled={pending || invalid}>{submitLabel}</Button>
      </>
    }>
      <form id={formId} onSubmit={submit} className="space-y-4">{children}</form>
    </Dialog>
  );
}

type Common = { pending: boolean; onClose: () => void };

export function LaborLineDialog({ order, pending, onClose, onSave }: Common & {
  order: MaintenanceOrder;
  onSave: (payload: AddLaborLinePayload) => void;
}) {
  const [chosenRate, setChosenRate] = useState<string | null>(null);
  const [hours, setHours] = useState('0.25');
  const [description, setDescription] = useState('');
  const [technicianId, setTechnicianId] = useState(order.technicianId ? String(order.technicianId) : null);
  const rates = useQuery({ queryKey: ['maintenance-catalog', 'labor-rates'], queryFn: maintenanceCatalogService.laborRates });
  const assignment = useQuery({
    queryKey: ['maintenance-catalog', 'vehicle-assignment', order.vehicleId],
    queryFn: () => maintenanceCatalogService.vehicleAssignments(order.vehicleId),
  });
  const modelId = assignment.data?.[0]?.vehicleModelId;
  const plans = useQuery({
    queryKey: ['maintenance-catalog', 'plans', modelId],
    queryFn: () => maintenanceCatalogService.plans(modelId),
    enabled: modelId != null,
  });
  const options = (rates.data ?? []).filter((rate) => rate.current && rate.verificationStatus !== 'PENDIENTE');
  const defaultRate = plans.data?.find((plan) => plan.active && options.some((rate) => rate.code === plan.defaultLaborRateCode))?.defaultLaborRateCode;
  const rate = chosenRate ?? defaultRate ?? '';
  const submit = () => onSave({
    laborRateCode: rate,
    hours: Number(hours),
    description: description.trim(),
    technicianId: technicianId ? Number(technicianId) : undefined,
  });

  return (
    <LineForm title="Añadir mano de obra" pending={pending} invalid={!rate || !description.trim()} onClose={onClose} onSubmit={submit}>
      <DataBoundary view={queryView(rates)} what="las tarifas"
        skeleton={<Skeleton className="h-10 w-full" />}
        empty={<EmptyState variant="no-data" title="Sin tarifas de mano de obra" />}
        onRetry={() => void rates.refetch()}>
        {() => <FormField label="Tarifa" required>
          {(field) => (
            <Select {...field} required value={rate} disabled={pending} onChange={(event) => setChosenRate(event.target.value)}>
              <option value="">Elige una tarifa</option>
              {options.map((option) => <option key={option.id} value={option.code}>
                {option.description + ' · ' + formatMoney(option.hourlyPrice, option.currency) + '/h'
                  + (option.verificationStatus === 'SIMULADO' ? ' · Precio simulado' : '')}
              </option>)}
            </Select>
          )}
        </FormField>}
      </DataBoundary>
      <FormField label="Tarea" required>
        {(field) => <Input {...field} required maxLength={200} disabled={pending} value={description}
          onChange={(event) => setDescription(event.target.value)} />}
      </FormField>
      <FormField label="Horas" required>
        {(field) => <Input {...field} type="number" required min={0.25} step={0.25} max={9999.75}
          disabled={pending} value={hours} onChange={(event) => setHours(event.target.value)} />}
      </FormField>
      <FormField label="Técnico">
        {(field) => <EntitySelect {...field} kind="user" value={technicianId} onChange={setTechnicianId} disabled={pending} />}
      </FormField>
    </LineForm>
  );
}

export function OtherChargeDialog({ pending, onClose, onSave }: Common & { onSave: (payload: AddOtherChargePayload) => void }) {
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [rate, setRate] = useState('0.18');
  const [documentRef, setDocumentRef] = useState('');
  return (
    <LineForm title="Añadir otro cargo" pending={pending} invalid={!description.trim() || !documentRef.trim()}
      onClose={onClose} onSubmit={() => onSave({
        description: description.trim(), amount: Number(amount), igvRate: Number(rate), documentRef: documentRef.trim(),
      })}>
      <FormField label="Descripción" required>
        {(field) => <Input {...field} required maxLength={200} disabled={pending} value={description}
          onChange={(event) => setDescription(event.target.value)} />}
      </FormField>
      <FormField label="Importe con IGV (S/)" required>
        {(field) => <Input {...field} type="number" required min={0} step={0.01} max={999999999999.99} disabled={pending}
          value={amount} onChange={(event) => setAmount(event.target.value)} />}
      </FormField>
      <FormField label="Tasa de IGV" required>
        {(field) => <Select {...field} value={rate} disabled={pending} onChange={(event) => setRate(event.target.value)}>
          <option value="0.18">18 %</option>
          <option value="0">0 %</option>
        </Select>}
      </FormField>
      <FormField label="Comprobante" required>
        {(field) => <Input {...field} required maxLength={60} disabled={pending} value={documentRef}
          onChange={(event) => setDocumentRef(event.target.value)} />}
      </FormField>
    </LineForm>
  );
}

export function ReceivePartDialog({ pending, onClose, onSave }: Common & { onSave: (payload: ReceivePartLinePayload) => void }) {
  const [document, setDocument] = useState('');
  return (
    <LineForm title="Recibir repuesto del catálogo" submitLabel="Recibir repuesto" pending={pending}
      onClose={onClose} onSubmit={() => onSave({ documentRef: document.trim() || undefined })}>
      <FormField label="Guía o comprobante">
        {(field) => <Input {...field} maxLength={60} disabled={pending} value={document}
          onChange={(event) => setDocument(event.target.value)} />}
      </FormField>
    </LineForm>
  );
}
