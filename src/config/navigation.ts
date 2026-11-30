/**
 * Menú del gestor agrupado por trabajos (ux-foundations R12.1, [D4]; `05-auditoria-ux.md` §6).
 *
 * Las rutas no cambian: solo el nombre y el grupo. "Despacho" entra en "Planificar y despachar"
 * en el paso 3, cuando exista `/dispatch`, y "Dashboard" pasa a "Atención" en el paso 4 (R12.2).
 */
import {
  AlertTriangle,
  BarChart3,
  BrainCircuit,
  LayoutDashboard,
  LifeBuoy,
  Map,
  Package,
  ScanSearch,
  Settings,
  Truck,
  UserRound,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

export type NavItem = {
  label: string;
  path: string;
  icon: LucideIcon;
  /** Otras rutas que también marcan la entrada como activa (alias antiguos). */
  match?: string[];
};

export type NavGroup = { id: string; label: string; items: NavItem[] };

export const navGroups: NavGroup[] = [
  {
    id: 'today',
    label: 'Hoy',
    items: [{ label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard }],
  },
  {
    id: 'attend',
    label: 'Atender',
    items: [
      // `/alerts` es el alias antiguo de la bandeja (`routes/index.tsx`).
      { label: 'Alertas IA', path: '/smartvision', icon: BrainCircuit, match: ['/alerts'] },
      { label: 'Evidencias', path: '/evidence-analyses', icon: ScanSearch },
      { label: 'Incidentes', path: '/incidents', icon: AlertTriangle },
    ],
  },
  {
    id: 'plan',
    label: 'Planificar y despachar',
    items: [
      { label: 'Rutas', path: '/routes', icon: Map },
      { label: 'Órdenes', path: '/orders', icon: Package },
    ],
  },
  {
    id: 'fleet',
    label: 'Flota',
    items: [
      { label: 'Vehículos', path: '/vehicles', icon: Truck },
      { label: 'Conductores', path: '/drivers', icon: Users },
      { label: 'Mantenimiento', path: '/maintenance', icon: Wrench },
    ],
  },
  {
    id: 'analyze',
    label: 'Analizar',
    items: [{ label: 'Reportes', path: '/reports', icon: BarChart3 }],
  },
];

/** Pie del menú, junto a "Cerrar sesión". */
export const navFooter: NavItem[] = [
  { label: 'Soporte', path: '/support', icon: LifeBuoy },
  { label: 'Perfil', path: '/profile', icon: UserRound },
  { label: 'Configuración', path: '/settings', icon: Settings },
];

/** La ruta de la entrada, sus subrutas (`/reports/42`) o un alias; nunca un prefijo suelto (`/routes-x`). */
export function isNavItemActive(item: NavItem, pathname: string): boolean {
  return [item.path, ...(item.match ?? [])].some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
