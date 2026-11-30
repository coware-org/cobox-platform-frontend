import type { SelectHTMLAttributes } from 'react';
import { cn } from '@/utils';
import type { AccessibleName } from './form-field';
import { CONTROL } from './tone';

/** Un `Select` sin nombre accesible no compila (ux-foundations R8.5, axe `select-name`): `aria-label`, `aria-labelledby` o el `id` de su `<label>` o de `FormField`. */
export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & AccessibleName;

export function Select({ className, ...props }: SelectProps) {
  return <select className={cn(CONTROL, className)} {...props} />;
}
