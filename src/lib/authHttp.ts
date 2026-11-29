import type { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { getAccessToken, notifySessionExpired } from './auth0Token.ts';

/**
 * Conecta un cliente axios con la sesión de Auth0: añade el token de acceso a cada petición y, si la
 * API responde 401, pide volver a iniciar sesión. Reemplaza los cuatro interceptores duplicados.
 */
export function attachAuth(instance: AxiosInstance): AxiosInstance {
  instance.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
    const token = await getAccessToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });
  instance.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
      if (error?.response?.status === 401) notifySessionExpired();
      return Promise.reject(error);
    },
  );
  return instance;
}

const RELOGIN_GUARD_MS = 60_000;

/**
 * Evita un bucle de redirecciones: si la API devuelve 401 incluso con un token recién emitido (por
 * ejemplo, una audiencia mal configurada), no se redirige más de una vez por minuto.
 */
export function shouldAttemptRelogin(lastAttemptAt: number | null, now: number): boolean {
  return lastAttemptAt === null || Number.isNaN(lastAttemptAt) || now - lastAttemptAt >= RELOGIN_GUARD_MS;
}
