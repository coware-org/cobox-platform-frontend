// Temporal: el estado vacío vive en `ui` (ux-foundations R6.3). Los usos actuales no eligen
// variante y siguen siendo "sin datos". Se borra en el PR de cierre (R13.5).
import { EmptyState as UiEmptyState, type EmptyStateProps as UiEmptyStateProps } from '@/components/ui/empty-state';

export type EmptyStateProps = Omit<UiEmptyStateProps, 'variant'> & { variant?: UiEmptyStateProps['variant'] };

export function EmptyState({ variant = 'no-data', ...props }: EmptyStateProps) {
  return <UiEmptyState variant={variant} {...props} />;
}
