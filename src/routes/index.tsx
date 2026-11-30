import { Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { useAuth0 } from '@auth0/auth0-react';
import { RoleGuard } from '@/app/auth';
import { AuthLayout, DashboardLayout, DriverLayout } from '@/components/layouts';
import { DriverAppNoticePage, LoginPage } from '@/features/auth';
import { DashboardPage } from '@/features/dashboard';
import { SmartVisionPage } from '@/features/smartvision';
import { EvidenceAnalysesPage } from '@/features/evidence-analyses';
import { VehiclesPage } from '@/features/vehicles';
import { DriversPage } from '@/features/drivers';
import { OrdersPage } from '@/features/orders';
import { RoutesPage } from '@/features/routes';
import { IncidentsPage } from '@/features/incidents';
import { MaintenancePage } from '@/features/maintenance';
import { PrintReportPage, ReportRunPage, ReportsPage } from '@/features/reports';
import { ProfilePage } from '@/features/profile';
import { SettingsPage } from '@/features/settings';
import { SupportPage, TicketDetailPage } from '@/modules/support';

function RootRedirect() {
  const { isLoading, isAuthenticated } = useAuth0();
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-500">Cargando...</p>
      </div>
    );
  }
  return isAuthenticated ? (
    <Navigate to="/dashboard" replace />
  ) : (
    <Navigate to="/auth/login" replace />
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
        <Route index element={<DriverAppNoticePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
