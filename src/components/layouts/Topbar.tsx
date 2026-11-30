import { Bell, Settings } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui';
import { useAlerts } from '@/features/alerts/hooks';
import { ProfileAvatar } from '@/features/profile/components/ProfileAvatar';
import { useAccountProfile } from '@/features/profile/hooks/useProfile';
import { roleLabel } from '@/features/profile/services/profileMappers';

/**
 * Campana: alertas IA abiertas segun el BFF de SmartVision (la misma consulta que la bandeja
 * filtrada por abiertas). Sin el dato (cargando o error) no se pinta ningun numero.
 */
function OpenAlertsBell() {
  const openAlerts = useAlerts('OPEN');
  const count = openAlerts.isSuccess ? openAlerts.data.alerts.length : null;
  return (
    <Link
      to="/smartvision?status=OPEN"
      className="relative text-slate-950 hover:text-[#0F766E]"
      aria-label={count === null ? 'Alertas IA abiertas' : `Alertas IA abiertas: ${count}`}
      title="Alertas IA abiertas"
    >
      <Bell className="h-5 w-5" />
      {count ? (
        <span
          aria-hidden="true"
          className="absolute -right-2 -top-2 min-w-[1.125rem] rounded-full bg-[#EF4444] px-1 text-center text-[10px] font-bold leading-[1.125rem] text-white ring-2 ring-white"
        >
          {count > 99 ? '99+' : count}
        </span>
      ) : null}
    </Link>
  );
}

export function Topbar() {
  const { account: profile, isLoading } = useAccountProfile();
  return (
    <header className="flex h-16 items-center justify-end border-b border-[#E2E8F0] bg-white px-6">
      <div className="flex items-center gap-4">
        <OpenAlertsBell />
        <Link to="/settings" className="text-slate-950 hover:text-[#0F766E]" aria-label="Configuración" title="Configuración">
          <Settings className="h-5 w-5" />
        </Link>
        <div className="h-8 w-px bg-[#E2E8F0]" />
        {isLoading ? (
          <div role="status" aria-label="Cargando cuenta"><Skeleton className="h-9 w-32" /></div>
        ) : profile ? (
          <Link to="/profile" aria-label="Ver mi perfil" className="flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-[#0F766E]">
            <div className="hidden max-w-48 text-right sm:block">
              <p className="truncate text-sm font-bold leading-5 text-slate-950">{profile.name}</p>
              {profile.roles.length ? <p className="text-xs text-[#64748B]">{profile.roles.map(roleLabel).join(', ')}</p> : null}
            </div>
            <ProfileAvatar key={profile.auth0Subject} name={profile.name} photoUrl={profile.photoUrl} className="h-9 w-9" />
          </Link>
        ) : null}
      </div>
    </header>
  );
}
