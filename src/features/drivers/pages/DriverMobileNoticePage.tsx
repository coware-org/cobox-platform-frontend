import { useAuth0 } from '@auth0/auth0-react';
import { Button, Card } from '@/components/ui';

export function DriverMobileNoticePage() {
  const { logout } = useAuth0();

  return (
    <Card className="space-y-3 p-6 text-center">
      <h1 className="text-2xl font-bold text-text">Accede desde la app móvil</h1>
      <p className="text-sm text-text-muted">La cuenta de conductor está habilitada. Para ver tus rutas y órdenes, usa la app móvil de CoBox.</p>
      <Button
        type="button"
        onClick={() => logout({ logoutParams: { returnTo: `${window.location.origin}/auth/login` } })}
      >
        Regresar a inicio
      </Button>
    </Card>
  );
}
