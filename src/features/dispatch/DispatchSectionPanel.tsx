import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, DataBoundary, EmptyState, Skeleton } from '@/components/ui';
import { mapView, queryView } from '@/lib/queryView';
import { cn } from '@/utils';
import {
  dispatchAvailabilityKey, loadDispatchAvailability, type DispatchAvailability,
  type DispatchPageData, type DispatchRequest, type DispatchSection,
} from './availability';

export function DispatchSectionPanel<T extends { id: number }>({
  title, section, firstPage, request, getPage, renderItem, selectedId,
}: {
  title: string;
  section: DispatchSection;
  firstPage: DispatchPageData<T> | null;
  request: DispatchRequest;
  getPage: (availability: DispatchAvailability) => DispatchPageData<T> | null;
  renderItem: (item: T) => ReactNode;
  selectedId?: number;
}) {
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors.at(-1);
  const next = useQuery({
    queryKey: [...dispatchAvailabilityKey, request, section, cursor],
    queryFn: ({ signal }) => loadDispatchAvailability(request, signal, { section, cursor: cursor! }),
    enabled: Boolean(cursor),
  });
  const view = cursor ? mapView(queryView(next), getPage) : null;
  const page = cursor ? (view && 'data' in view ? view.data : null) : firstPage;

  const list = (data: DispatchPageData<T> | null) => {
    if (!data) return <EmptyState variant="unavailable" title="Sección no disponible" />;
    if (data.items.length === 0) return <EmptyState variant="no-data" title="Sin resultados en esta consulta" />;
    return <ul className="divide-y divide-border">{data.items.map((item) => (
      <li key={item.id} className={cn('space-y-2 border-l-4 border-l-transparent py-3 pr-4 pl-3',
        item.id === selectedId && 'border-l-brand bg-brand-subtle')}>{renderItem(item)}</li>
    ))}</ul>;
  };

  return (
    <Card className="min-w-0 overflow-hidden">
      <h2 className="border-b border-border bg-surface-muted px-4 py-3 text-base font-semibold text-text">{title}</h2>
      {view ? (
        <DataBoundary view={view} what={title.toLowerCase()} skeleton={<Skeleton className="m-4 h-20" />}
          empty={list(null)} onRetry={() => void next.refetch()}>
          {list}
        </DataBoundary>
      ) : list(page ?? null)}
      {cursor || page?.nextCursor ? (
        <div className="flex justify-between gap-2 border-t border-border px-3 py-2">
          <Button variant="ghost" disabled={!cursor} onClick={() => setCursors((previous) => previous.slice(0, -1))}>Anterior</Button>
          <Button variant="ghost" disabled={!page?.nextCursor || next.isFetching} onClick={() => {
            if (page?.nextCursor) setCursors((previous) => [...previous, page.nextCursor!]);
          }}>Siguiente</Button>
        </div>
      ) : null}
    </Card>
  );
}
