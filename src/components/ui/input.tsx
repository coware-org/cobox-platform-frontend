import type { InputHTMLAttributes } from 'react';
import { cn } from '@/utils';
import type { AccessibleName } from './form-field';
import { CONTROL } from './tone';

/** Un `Input` sin nombre accesible no compila (ux-foundations R8.5): `aria-label`, `aria-labelledby` o el `id` de su `<label>` o de `FormField`. */
export type InputProps = InputHTMLAttributes<HTMLInputElement> & AccessibleName;

export function Input({ className, ...props }: InputProps) {
  return <input className={cn(CONTROL, 'w-full', className)} {...props} />;
}
