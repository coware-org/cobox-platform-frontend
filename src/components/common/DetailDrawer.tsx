// Temporal: el panel lateral vive en `ui/drawer` (ux-foundations R8.1). Se borra en el PR de
// cierre (R13.5).
import type { ReactNode } from 'react';
import { Drawer, type DrawerProps, type DrawerWidth } from '@/components/ui/drawer';

export { DrawerSection as DetailSection, type DrawerSectionProps as DetailSectionProps } from '@/components/ui/drawer';

type DetailDrawerProps = Omit<DrawerProps, 'open' | 'width' | 'className'> & {
  /** Siempre abierto si no se indica: los usos actuales lo montan solo cuando hay detalle. */
  open?: boolean;
  /** Un ancho del `Drawer` o, en los usos antiguos, la clase de ancho (`md:w-[36rem]`). */
  width?: DrawerWidth | string;
};

export function DetailDrawer({ open = true, width, ...props }: DetailDrawerProps) {
  const named = width === 'sm' || width === 'md' || width === 'lg';
  return <Drawer {...props} open={open} width={named ? width : undefined} className={named ? undefined : width} />;
}

type DetailFieldProps = {
  label: string;
  children: ReactNode;
};

export function DetailField({ label, children }: DetailFieldProps) {
  return (
    <div>
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <div className="mt-1 text-sm break-words text-gray-900">{children}</div>
    </div>
  );
}