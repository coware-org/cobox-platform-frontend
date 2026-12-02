import { cn } from '@/utils';

type SkeletonProps = {
  className?: string;
};

export function Skeleton({ className }: SkeletonProps) {
  return <div aria-hidden="true" className={cn('motion-safe:animate-pulse rounded-md bg-surface-muted', className)} />;
}
