import { Link, useLocation } from 'react-router-dom';
import { useAuth0 } from '@auth0/auth0-react';
import { LogOut, Truck } from 'lucide-react';
import { FOCUS_RING } from '@/components/ui/tone';
import { isNavItemActive, navFooter, navGroups, type NavItem } from '@/config/navigation';
import { cn } from '@/utils';

const ITEM = `relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${FOCUS_RING}`;
/** Activa: fondo de marca, texto blanco, semibold y barra lateral; no depende solo del color (R12.3). */
const ITEM_ACTIVE = 'bg-brand font-semibold text-surface before:absolute before:inset-y-1 before:-left-3 before:w-1 before:rounded-r before:bg-brand';
const ITEM_IDLE = 'font-medium text-text hover:bg-brand-subtle hover:text-brand';

function SidebarLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isNavItemActive(item, pathname);
  const Icon = item.icon;
  return (
    <li>
      <Link to={item.path} aria-current={active ? 'page' : undefined} className={cn(ITEM, active ? ITEM_ACTIVE : ITEM_IDLE)}>
        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
        {item.label}
      </Link>
    </li>
  );
}

export function Sidebar() {
  const { logout: auth0Logout } = useAuth0();
  const { pathname } = useLocation();

  const handleLogout = () => {
    auth0Logout({ logoutParams: { returnTo: window.location.origin + '/auth/login' } });
  };

  return (
    <aside className="flex h-full min-h-0 flex-col border-r border-border bg-surface text-text">
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-border px-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-surface">
          <Truck className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <p className="text-sm font-bold leading-5">CoBox</p>
          <p className="text-xs text-brand">SmartVision</p>
        </div>
      </div>
      <nav aria-label="Principal" className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => (
          <div key={group.id}>
            <h2 id={`nav-${group.id}`} className="px-3 pb-1 text-xs font-medium text-text-muted">
              {group.label}
            </h2>
            <ul aria-labelledby={`nav-${group.id}`} className="space-y-0.5">
              {group.items.map((item) => (
                <SidebarLink key={item.path} item={item} pathname={pathname} />
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="shrink-0 border-t border-border px-3 py-2">
        <nav aria-label="Cuenta y ayuda">
          <ul className="space-y-0.5">
            {navFooter.map((item) => (
              <SidebarLink key={item.path} item={item} pathname={pathname} />
            ))}
          </ul>
        </nav>
        <button type="button" onClick={handleLogout} className={cn(ITEM, ITEM_IDLE, 'w-full')}>
          <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
