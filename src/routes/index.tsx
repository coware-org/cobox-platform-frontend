import { Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import {
  PENDING_CLIENT_SIGNUP_KEY,
  PENDING_DRIVER_SIGNUP_KEY,
  RoleGuard,
  getRootRedirectPath,
  useCoboxRoles,
} from '@/app/auth';
import { AuthLayout, DashboardLayout, DriverLayout } from '@/components/layouts';
import { LoginPage } from '@/features/auth';
import { DriverMobileNoticePage, DriverRegistrationPage } from '@/features/drivers/pages';
import { ClientRegistrationPage } from '@/features/profile/pages';
import { DashboardPage } from '@/features/dashboard';
import { SmartVisionPage } from '@/features/smartvision';
import { EvidenceAnalysesPage } from '@/features/evidence-analyses';
import { VehiclesPage } from '@/features/vehicles';
import { DriversPage } from '@/features/drivers';
import { OrdersPage } from '@/features/orders';
import { RoutesPage } from '@/features/routes';
import { DispatchPage } from '@/features/dispatch/DispatchPage';
import { IncidentsPage } from '@/features/incidents';
import { MaintenancePage } from '@/features/maintenance';
import { PrintReportPage, ReportRunPage, ReportsPage } from '@/features/reports';
import { ProfilePage } from '@/features/profile';
import { SettingsPage } from '@/features/settings';
import { SupportPage, TicketDetailPage } from '@/modules/support';

function RootRedirect() {
  const { isLoading, isAuthenticated, roles } = useCoboxRoles();
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <p className="text-sm text-text-muted">Cargando...</p>
      </div>
    );
  }
  if (!isAuthenticated) return <Navigate to="/auth/login" replace />;

  return (
    <Navigate
      to={getRootRedirectPath(
        roles,
        localStorage.getItem(PENDING_DRIVER_SIGNUP_KEY),
        undefined,
        localStorage.getItem(PENDING_CLIENT_SIGNUP_KEY),
      )}
      replace
    />
  );
}

/**
 * La bandeja de alertas vive en SmartVision IA. `/alerts` se conserva solo
 * como alias para no romper enlaces profundos (por ejemplo `?alertId=`),
 * reenviando la query string completa.
 */
function AlertsRedirect() {
  const [searchParams] = useSearchParams();
  const search = searchParams.toString();

  return <Navigate to={{ pathname: '/smartvision', search }} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      {/* Ruta del renderer de PDF: sin sesion ni red, dibuja solo el documento inyectado. */}
      <Route path="/print/reports" element={<PrintReportPage />} />
      <Route path="/auth" element={<AuthLayout />}>
        <Route path="login" element={<LoginPage />} />
        <Route path="driver-registration" element={<DriverRegistrationPage />} />
        <Route path="client-registration" element={<ClientRegistrationPage />} />
      </Route>
      <Route element={<RoleGuard require="ROLE_MANAGER"><DashboardLayout /></RoleGuard>}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/smartvision" element={<SmartVisionPage />} />
        <Route path="/alerts" element={<AlertsRedirect />} />
        <Route path="/evidence-analyses" element={<EvidenceAnalysesPage />} />
        <Route path="/vehicles" element={<VehiclesPage />} />
        <Route path="/drivers" element={<DriversPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/routes" element={<RoutesPage />} />
        <Route path="/dispatch" element={<DispatchPage />} />
        <Route path="/incidents" element={<IncidentsPage />} />
        <Route path="/maintenance" element={<MaintenancePage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/reports/:runId" element={<ReportRunPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/support/:id" element={<TicketDetailPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="/driver" element={<DriverLayout />}>
        <Route index element={<DriverMobileNoticePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
