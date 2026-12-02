import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/utils';
import { FOCUS_RING } from './tone';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-surface hover:bg-brand-hover',
  secondary: 'border border-border-control bg-surface text-text hover:bg-surface-muted',
  ghost: 'text-text-muted hover:bg-surface-muted hover:text-text',
  // El rojo anterior daba 3,8:1 sobre blanco (axe color-contrast): el texto del tono crítico pasa AA.
  danger: 'text-status-critical-fg hover:bg-status-critical-bg',
};

export function Button({ className, variant = 'primary', type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        variants[variant],
        FOCUS_RING,
        className,
      )}
      {...props}
    />
  );
}
