import { Truck } from 'lucide-react';
import { cn } from '@/utils';

export function BrandSignature({ large = false }: { large?: boolean }) {
  return (
    <div className="inline-flex items-center gap-3">
      <span className={cn('grid shrink-0 place-items-center rounded-lg bg-brand text-surface', large ? 'size-16' : 'size-9')}>
        <Truck className={large ? 'size-9' : 'size-5'} aria-hidden="true" />
      </span>
      <div>
        <p className={cn('font-bold leading-tight text-text', large ? 'text-xl' : 'text-sm')}>CoBox</p>
        <p className={cn('text-brand', large ? 'text-sm' : 'text-xs')}>SmartVision</p>
      </div>
    </div>
  );
}
