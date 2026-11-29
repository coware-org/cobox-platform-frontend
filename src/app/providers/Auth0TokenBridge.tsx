import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth0 } from '@auth0/auth0-react';
import { setAuthTokenGetter, setSessionExpiredHandler, shouldAttemptRelogin } from '@/lib';

const RELOGIN_KEY = 'cobox:relogin-at';

function readLastRelogin(): number | null {
  try {
    const value = sessionStorage.getItem(RELOGIN_KEY);
    return value === null ? null : Number(value);
  } catch {
    return null;
  }
}

function writeLastRelogin(now: number) {
  try {
    sessionStorage.setItem(RELOGIN_KEY, String(now));
  } catch { /* almacenamiento no disponible: se intenta igual */ }
}

export function Auth0TokenBridge({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, user, getAccessTokenSilently, loginWithRedirect } = useAuth0();

  const queryClient = useQueryClient();
  const previousSubject = useRef<string | null | undefined>(undefined);
  const subject = isAuthenticated ? user?.sub ?? null : null;

  useEffect(() => {
    if (isLoading) return;
    if (previousSubject.current !== undefined && previousSubject.current !== subject) {
      queryClient.clear();
    }
    previousSubject.current = subject;
    if (isAuthenticated) {
      setAuthTokenGetter(async () => {
        const token = await getAccessTokenSilently();
        if (!token) throw new Error('No se recibió un token de acceso.');
        return token;
      });
    } else {
      setAuthTokenGetter(null);
    }
  }, [isAuthenticated, isLoading, subject, queryClient, getAccessTokenSilently]);

  // Restos del login por contraseña anterior a Auth0: el token viejo ya no se usa y no debe quedar.
  useEffect(() => {
    try {
      localStorage.removeItem('cobox_token');
    } catch { /* almacenamiento no disponible */ }
  }, []);

  // Sesión que ya no se renueva en silencio, o 401 de la API: volver a Universal Login conservando
  // la ruta actual, como mucho una vez por minuto para no entrar en bucle.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      const now = Date.now();
      if (!shouldAttemptRelogin(readLastRelogin(), now)) return;
      writeLastRelogin(now);
      void loginWithRedirect({
        appState: { returnTo: `${window.location.pathname}${window.location.search}` },
      });
    });
    return () => setSessionExpiredHandler(null);
  }, [loginWithRedirect]);

  return <>{children}</>;
}
