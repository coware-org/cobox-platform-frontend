import { Link, useLocation } from 'react-router-dom';
import { useAuth0 } from '@auth0/auth0-react';
import { LogOut } from 'lucide-react';
import { FOCUS_RING } from '@/components/ui/tone';
import { isNavItemActive, navFooter, navGroups, type NavItem } from '@/config/navigation';
import { cn } from '@/utils';
import { BrandSignature } from './BrandSignature';

const ITEM = `relative flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm whitespace-nowrap xl:gap-3 xl:px-3 xl:py-2 transition-colors ${FOCUS_RING}`;
/** Activa: fondo de marca, texto blanco, semibold y barra lateral; no depende solo del color (R12.3). */
const ITEM_ACTIVE = 'bg-brand font-semibold text-surface before:absolute before:inset-y-1 before:-left-2 xl:before:-left-3 before:w-1 before:rounded-r before:bg-brand';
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
    <aside className="flex min-h-0 min-w-0 flex-col border-b border-border bg-surface text-text md:h-full md:border-r md:border-b-0">
      <div className="hidden h-16 shrink-0 items-center border-b border-border px-4 md:flex xl:px-6">
        <BrandSignature />
      </div>
      <nav aria-label="Principal" className="flex min-h-0 flex-1 gap-4 overflow-x-auto px-2 py-2 md:block md:space-y-3 md:overflow-y-auto xl:space-y-4 xl:px-3 xl:py-4">
        {navGroups.map((group) => (
          <div key={group.id} className="shrink-0">
            <h2 id={`nav-${group.id}`} className="px-2 pb-1 text-xs font-medium text-text-muted xl:px-3">
              {group.label}
            </h2>
            <ul aria-labelledby={`nav-${group.id}`} className="flex gap-1 md:block md:space-y-0.5">
              {group.items.map((item) => (
                <SidebarLink key={item.path} item={item} pathname={pathname} />
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex shrink-0 gap-1 overflow-x-auto border-t border-border px-2 py-1 md:block xl:px-3 xl:py-2">
        <nav aria-label="Cuenta y ayuda">
          <ul className="flex gap-1 md:block md:space-y-0.5">
            {navFooter.map((item) => (
              <SidebarLink key={item.path} item={item} pathname={pathname} />
            ))}
          </ul>
        </nav>
        <button type="button" onClick={handleLogout} className={cn(ITEM, ITEM_IDLE, 'md:w-full')}>
          <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
