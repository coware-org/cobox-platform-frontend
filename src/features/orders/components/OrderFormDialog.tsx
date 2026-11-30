import { useState } from 'react';
import { Button, Dialog, Input, Select } from '@/components/ui';
import { orderSchema } from '../validations';
import type { CreateOrderPayload, OrderClient } from '../types';

type OrderFormDialogProps = {
  open: boolean;
  isSubmitting: boolean;
  clients: OrderClient[];
  isClientsLoading: boolean;
  isClientsError: boolean;
  onRetryClients: () => void;
  onClose: () => void;
  onSubmit: (payload: CreateOrderPayload) => void;
};

export function OrderFormDialog({
  open,
  isSubmitting,
  clients,
  isClientsLoading,
  isClientsError,
  onRetryClients,
  onClose,
  onSubmit,
}: OrderFormDialogProps) {
  const [clientId, setClientId] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('Perú');
  const [postalCode, setPostalCode] = useState('');
  const [lat, setLat] = useState('-12.046374');
  const [lng, setLng] = useState('-77.042793');
  const [notes, setNotes] = useState('');
  const [weight, setWeight] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    const payloadRaw = {
      clientId: Number(clientId),
      addressLine,
      city,
      country,
      postalCode,
      referenceLatitude: Number(lat),
      referenceLongitude: Number(lng),
      notes,
      weightKg: Number(weight),
    };

    const result = orderSchema.safeParse(payloadRaw);
    if (!result.success) {
      setValidationError(result.error.issues[0]?.message ?? 'Datos inválidos');
      return;
    }

    setValidationError(null);
    onSubmit(result.data);
  };

  return (
    <Dialog open={open} title="Crear Orden de Entrega" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {validationError && (
          <p className="rounded-lg bg-status-critical-bg p-3 text-sm font-medium text-status-critical-fg">{validationError}</p>
        )}

        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="order-client" className="block text-sm font-medium text-text-muted">Cliente</label>
            <Select
              id="order-client"
              value={clientId}
              onChange={(event) => setClientId(event.target.value)}
              className="mt-1 w-full min-w-0"
              disabled={isSubmitting || isClientsLoading || isClientsError || clients.length === 0}
              required
            >
              <option value="">
                {isClientsLoading ? 'Cargando clientes...' : clients.length ? 'Selecciona un cliente' : 'No hay clientes disponibles'}
              </option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}{client.email && client.email !== client.name ? ` — ${client.email}` : ''}
                </option>
              ))}
            </Select>
            {isClientsError ? (
              <div className="mt-1 flex items-center gap-2">
                <p role="alert" className="text-sm text-status-critical-fg">No se pudo cargar la lista de clientes.</p>
                <Button type="button" variant="ghost" onClick={onRetryClients}>Reintentar</Button>
              </div>
            ) : null}
          </div>
          <div className="min-w-0">
            <label className="block text-sm font-medium text-text-muted">Peso (Kg)</label>
            <Input aria-label="Peso (Kg)"
              type="number"
              step="0.01"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="Ej. 12.5"
              className="mt-1"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-text-muted">Dirección</label>
          <Input aria-label="Dirección"
            value={addressLine}
            onChange={(e) => setAddressLine(e.target.value)}
            placeholder="Ej. Av. Primavera 120"
            className="mt-1"
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-text-muted">Ciudad</label>
            <Input aria-label="Ciudad"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Ej. Lima"
              className="mt-1"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-muted">País</label>
            <Input aria-label="País"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="Ej. Perú"
              className="mt-1"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-muted">Código Postal</label>
            <Input aria-label="Código Postal"
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              placeholder="Ej. 15001"
              className="mt-1"
              required
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-text-muted">Latitud de Referencia</label>
            <Input aria-label="Latitud de Referencia"
              type="number"
              step="any"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              placeholder="Ej. -12.0463"
              className="mt-1"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-muted">Longitud de Referencia</label>
            <Input aria-label="Longitud de Referencia"
              type="number"
              step="any"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              placeholder="Ej. -77.0427"
              className="mt-1"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-text-muted">Notas / Descripción</label>
          <Input aria-label="Notas / Descripción"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Instrucciones especiales de entrega..."
            className="mt-1"
          />
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-border">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting || isClientsLoading || isClientsError || clients.length === 0}>
            {isSubmitting ? 'Creando...' : 'Crear Orden'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
