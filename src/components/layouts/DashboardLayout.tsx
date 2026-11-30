import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth0 } from '@auth0/auth0-react';
import { ProfileIncompleteBanner } from '@/features/profile/components/ProfileIncompleteBanner';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

/**
 * Menú de 16 rem y contenido en `minmax(0,1fr)`: el contenido puede encogerse en vez de empujar la
 * página hacia la derecha, de 1024 a 1920 px (ux-foundations R12.4, U08). El scroll vertical es
 * de `main`; el horizontal, si hace falta, lo lleva cada tabla dentro de su caja.
 */
export function DashboardShell({ sidebar, header, children }: { sidebar: ReactNode; header: ReactNode; children: ReactNode }) {
  return (
    <div className="grid h-screen grid-cols-[16rem_minmax(0,1fr)] overflow-hidden bg-canvas">
      {sidebar}
      <div className="flex min-h-0 min-w-0 flex-col">
        {header}
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

export function DashboardLayout() {
  const { isAuthenticated, isLoading } = useAuth0();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-canvas">
        <p className="text-sm text-text-muted">Cargando…</p>
      </div>
    );
  }

  if (!isAuthenticated) return <Navigate to="/auth/login" replace state={{ from: location }} />;

  return (
    <DashboardShell
      sidebar={<Sidebar />}
      header={
        <>
          <Topbar />
          <ProfileIncompleteBanner />
        </>
      }
    >
      <Outlet />
    </DashboardShell>
  );
}
