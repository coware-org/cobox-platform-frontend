import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth0 } from '@auth0/auth0-react';
import { ProfileIncompleteBanner } from '@/features/profile/components/ProfileIncompleteBanner';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

/**
 * La navegación pasa arriba a alto zoom. En escritorio angosto ocupa 12 rem, y en ancho 16 rem.
 * El desplazamiento vertical de la página vive en main. Las tablas pueden desplazarse dentro de su caja.
 */
export function DashboardShell({ sidebar, header, children }: { sidebar: ReactNode; header: ReactNode; children: ReactNode }) {
  return (
    <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-canvas md:grid-cols-[12rem_minmax(0,1fr)] md:grid-rows-1 xl:grid-cols-[16rem_minmax(0,1fr)]">
      {sidebar}
      <div className="flex min-h-0 min-w-0 flex-col">
        {header}
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto p-4 lg:p-6 xl:p-8">{children}</main>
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
