import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth0 } from '@auth0/auth0-react';
import { PENDING_DRIVER_SIGNUP_KEY, useCoboxRoles } from '@/app/auth';
import { Button, Card, Input } from '@/components/ui';
import { useCreateDriver } from '../hooks';
import { validateCreateDriver } from '../validations';

export function DriverRegistrationPage() {
  const { user, isAuthenticated, isLoading, logout } = useAuth0();
  const { roles } = useCoboxRoles();
  const createDriver = useCreateDriver();
  const [licenceNumber, setLicenceNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);

  useEffect(() => {
    localStorage.removeItem(PENDING_DRIVER_SIGNUP_KEY);
  }, []);

  if (isLoading) {
    return <p role="status" className="text-center text-sm text-slate-500">Verificando tu cuenta...</p>;
  }

  if (!isAuthenticated) return <Navigate to="/auth/login" replace />;

  if (registered) {
    return (
      <section role="status" className="space-y-4 text-center">
        <h1 className="text-2xl font-bold text-slate-950">Gracias por registrarte como conductor</h1>
        <p className="text-sm text-slate-600">Tu registro está listo. Para trabajar, accede desde la app móvil de CoBox.</p>
        <Button
          type="button"
          onClick={() => logout({ logoutParams: { returnTo: `${window.location.origin}/auth/login` } })}
        >
          Regresar a inicio
        </Button>
      </section>
    );
  }

  if (!roles.includes('ROLE_DRIVER')) {
    return (
      <section className="space-y-4 text-center">
        <h1 className="text-2xl font-bold text-slate-950">No se pudo habilitar el registro</h1>
        <p role="alert" className="text-sm text-slate-600">
          Auth0 no habilitó el rol de conductor en tu cuenta. No se envió ningún registro al backend.
          Cierra sesión e inténtalo después de que se corrija la configuración.
        </p>
        <Button
          type="button"
          onClick={() => logout({ logoutParams: { returnTo: `${window.location.origin}/auth/login` } })}
        >
          Cerrar sesión
        </Button>
      </section>
    );
  }

  const email = user?.email ?? '';

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (createDriver.isPending) return;

    const payload = { email, licenceNumber: licenceNumber.trim() };
    const validationError = validateCreateDriver(payload);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    try {
      await createDriver.mutateAsync(payload);
      setRegistered(true);
    } catch {
      setError('No se pudo completar el registro. Revisa la licencia e inténtalo nuevamente.');
    }
  };

  return (
    <section className="space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-slate-950">Completa tu registro de conductor</h1>
        <p className="mt-2 text-sm text-slate-500">Usaremos el correo autenticado con Auth0 para crear tu cuenta de conductor.</p>
      </div>
      <Card className="space-y-4 p-5">
        <p className="text-sm text-slate-600"><span className="font-medium">Correo de Auth0:</span> {email || 'No disponible'}</p>
        <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
          <div className="space-y-1">
            <label htmlFor="driver-licenceNumber" className="block text-sm font-medium text-slate-700">Número de licencia</label>
            <Input
              id="driver-licenceNumber"
              value={licenceNumber}
              onChange={(event) => setLicenceNumber(event.target.value)}
              maxLength={10}
              required
            />
          </div>
          {error ? <p role="alert" className="text-sm text-[#EF4444]">{error}</p> : null}
          <Button type="submit" className="w-full" disabled={createDriver.isPending}>
            {createDriver.isPending ? 'Registrando...' : 'Completar registro'}
          </Button>
        </form>
      </Card>
    </section>
  );
}
