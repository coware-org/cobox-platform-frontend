import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useCoboxRoles } from '@/app/auth';

export function DriverLayout() {
  const { roles, isLoading, isAuthenticated } = useCoboxRoles();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <p className="text-sm text-text-muted">Cargando...</p>
      </div>
    );
  }

  if (!isAuthenticated || !roles.includes('ROLE_DRIVER')) {
    return <Navigate to="/auth/login" replace state={isAuthenticated ? undefined : { from: location }} />;
  }

  return (
    <div className="min-h-screen bg-canvas">
      <main className="mx-auto flex min-h-screen max-w-3xl items-center justify-center p-4">
        <Outlet />
      </main>
    </div>
  );
}
