import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, DataBoundary, DetailList, Drawer, DrawerSection, EmptyState, EntityLink, Skeleton, StatusBadge } from '@/components/ui';
import { formatDate, formatDateTime, formatMoney, formatPercent, formatQuantity } from '@/lib/format';
import { queryView } from '@/lib/queryView';
import { maintenanceCatalogService as catalog } from '../services/maintenanceCatalogService';
import { StockReceiptDialog } from './CatalogWriteDialogs';

const MOVEMENT_LABELS = { RECEIPT: 'Recepción', ISSUE: 'Entrega', RETURN: 'Devolución', ADJUSTMENT: 'Ajuste' } as const;

export function CatalogPartDrawer({ partId, onClose }: { partId: number; onClose: () => void }) {
  const [receiving, setReceiving] = useState(false);
  const part = useQuery({ queryKey: ['maintenance-catalog', 'part', partId], queryFn: () => catalog.part(partId) });
  const summary = part.data?.part;

  return (
    <>
      <Drawer open title={summary?.description ?? 'Detalle de repuesto'} onClose={onClose}
        subtitle={summary?.sku}
        footer={summary?.active ? <Button onClick={() => setReceiving(true)}>Registrar recepción</Button> : null}>
        <DataBoundary view={queryView(part)} what="el repuesto"
          skeleton={<Skeleton className="h-24 w-full" />}
          empty={<EmptyState variant="no-data" title="Este repuesto no existe" />}
          onRetry={() => void part.refetch()}>
          {(detail) => (
            <>
              <DrawerSection title="Precios por proveedor">
                {detail.prices.length ? (
                  <ul className="space-y-2">
                    {detail.prices.map((price) => (
                      <li key={price.id} className="space-y-2 rounded-lg bg-surface-muted px-3 py-2 text-sm text-text">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p>{price.supplier.legalName + (price.preferred ? ' · Preferido' : '')}</p>
                          <StatusBadge domain="maintenance.priceStatus" value={price.verificationStatus} size="sm" />
                        </div>
                        <DetailList columns={2} items={[
                          { label: 'Precio con IGV', value: formatMoney(price.unitPrice, price.currency) },
                          { label: 'IGV', value: formatPercent(price.igvRate, 2) },
                          { label: 'Inicio de vigencia', value: formatDate(price.validFrom) },
                          { label: 'Fin de vigencia', value: price.validTo ? formatDate(price.validTo) : 'Sin fecha de fin' },
                        ]} />
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-text-muted">Sin precios registrados.</p>}
              </DrawerSection>
              <DrawerSection title="Modelos compatibles">
                {detail.vehicleModels.length ? <ul className="space-y-1 text-sm">
                  {detail.vehicleModels.map((model) => <li key={model.id}>{model.code + ' · ' + model.brand + ' ' + model.model}</li>)}
                </ul> : <p className="text-sm text-text-muted">Compatibilidad por confirmar.</p>}
              </DrawerSection>
              <DrawerSection title="Stock por ubicación">
                {detail.stock.length ? <DetailList items={detail.stock.map((stock) => ({
                  label: stock.locationName,
                  value: formatQuantity(stock.onHand, detail.part.unit)
                    + ' · Mínimo ' + formatQuantity(stock.reorderPoint, detail.part.unit),
                }))} /> : <p className="text-sm text-text-muted">Sin saldo registrado.</p>}
              </DrawerSection>
              <DrawerSection title="Movimientos recientes">
                {detail.recentMovements.length ? <ol className="space-y-2">
                  {detail.recentMovements.map((item) => (
                    <li key={item.id} className="rounded-lg bg-surface-muted px-3 py-2 text-sm text-text">
                      <p>{MOVEMENT_LABELS[item.type] + ' · ' + formatQuantity(item.quantity, detail.part.unit)}</p>
                      <p className="text-xs text-text-muted">{formatDateTime(item.createdAt) + ' · ' + item.locationCode}</p>
                      {item.documentRef ? <span className="text-xs text-text-muted">{item.documentRef}</span> : null}
                      {item.maintenanceOrderId ? <EntityLink kind="maintenanceOrder" id={item.maintenanceOrderId} /> : null}
                    </li>
                  ))}
                </ol> : <p className="text-sm text-text-muted">Sin movimientos registrados.</p>}
              </DrawerSection>
            </>
          )}
        </DataBoundary>
      </Drawer>
      {receiving && summary ? <StockReceiptDialog part={summary} onClose={() => setReceiving(false)} /> : null}
    </>
  );
}
