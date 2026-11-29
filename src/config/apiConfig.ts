type Env = Record<string, string | boolean | undefined>;

const DEFAULT_API_URL = 'http://localhost';

const text = (value: string | boolean | undefined) => (typeof value === 'string' ? value.trim() : '');
const withoutTrailingSlash = (url: string) => url.replace(/\/+$/, '');

/** Base del backend (ALB/CloudFront), sin barra final. */
export function resolveApiBaseUrl(env: Env): string {
  return withoutTrailingSlash(text(env.VITE_API_URL) || DEFAULT_API_URL);
}

/**
 * Base de report-service, incluido `/api/v1`.
 *
 * Los informes viajan por el mismo CloudFront/ALB que el resto de la API (`/api/v1/reports/*`), así
 * que sin `VITE_REPORTS_API_URL` se deriva de `VITE_API_URL`. Antes el valor por defecto era
 * `http://localhost:8080/api/v1`: un despliegue que no definía la variable llamaba a localhost
 * desde el navegador del usuario y todas las peticiones de informes fallaban.
 */
export function resolveReportsBaseUrl(env: Env): string {
  const explicit = text(env.VITE_REPORTS_API_URL);
  if (explicit) return withoutTrailingSlash(explicit);
  return `${resolveApiBaseUrl(env)}/api/v1`;
}
