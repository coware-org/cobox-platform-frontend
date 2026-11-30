import { useAuth0 } from '@auth0/auth0-react';
import { Navigate, useLocation } from 'react-router-dom';
import { returnToFromState } from '@/app/auth/returnTo';
import {
  CLIENT_REGISTRATION_PATH,
  DRIVER_REGISTRATION_PATH,
  PENDING_CLIENT_SIGNUP_KEY,
  PENDING_DRIVER_SIGNUP_KEY,
} from '@/app/auth/authRedirect';
import { Button } from '@/components/ui';

export function LoginForm() {
  const {
    isLoading,
    isAuthenticated,
    error,
    loginWithRedirect,
  } = useAuth0();

  const location = useLocation();
  // Vuelve a la ruta que el guarda interceptó (deep link). Sin ella va a `/`, que redirige según
  // el rol y los registros pendientes.
  const returnTo = returnToFromState(location.state);

  const login = () => {
    localStorage.removeItem(PENDING_DRIVER_SIGNUP_KEY);
    localStorage.removeItem(PENDING_CLIENT_SIGNUP_KEY);
    loginWithRedirect({ appState: { returnTo } });
  };
  const signup = (type: 'driver' | 'client') => {
    const isDriverSignup = type === 'driver';
    const pendingKey = isDriverSignup ? PENDING_DRIVER_SIGNUP_KEY : PENDING_CLIENT_SIGNUP_KEY;
    const otherPendingKey = isDriverSignup ? PENDING_CLIENT_SIGNUP_KEY : PENDING_DRIVER_SIGNUP_KEY;
    localStorage.setItem(pendingKey, String(Date.now()));
    localStorage.removeItem(otherPendingKey);
    loginWithRedirect({
      appState: { returnTo: isDriverSignup ? DRIVER_REGISTRATION_PATH : CLIENT_REGISTRATION_PATH },
      authorizationParams: { screen_hint: 'signup', cobox_signup_type: type },
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <p className="text-center text-sm text-text-muted">Cargando...</p>
        <Button type="button" disabled className="w-full">
          Cargando...
        </Button>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={returnTo} replace />;
  }

  return (
    <div className="space-y-4">
      {error ? (
        <p className="text-sm font-medium text-status-critical-fg">{error.message}</p>
      ) : null}
      <Button type="button" onClick={login} className="w-full">
        Ingresar
      </Button>
      <Button
        type="button"
        onClick={() => signup('driver')}
        variant="secondary"
        className="w-full"
      >
        Registrarse como conductor
      </Button>
      <Button
        type="button"
        onClick={() => signup('client')}
        variant="secondary"
        className="w-full"
      >
        Registrarse como cliente
      </Button>
    </div>
  );
}
