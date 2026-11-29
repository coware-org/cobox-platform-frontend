export type Auth0Config = {
  domain: string;
  clientId: string;
  audience: string;
};

type Env = Record<string, string | boolean | undefined>;

const REQUIRED = {
  domain: 'VITE_AUTH0_DOMAIN',
  clientId: 'VITE_AUTH0_CLIENT_ID',
  audience: 'VITE_AUTH0_AUDIENCE',
} as const;

export class Auth0ConfigError extends Error {
  readonly missing: string[];

  constructor(missing: string[]) {
    super(`Falta configuración de Auth0: ${missing.join(', ')}.`);
    this.name = 'Auth0ConfigError';
    this.missing = missing;
  }
}

/**
 * Lee la configuración de Auth0 y falla al arrancar si falta algo.
 *
 * La audiencia es obligatoria: sin ella Auth0 emite un token sin el `aud` de la API y todos los
 * servicios responden 401, un fallo silencioso que se ve como «la app no carga datos». El dominio se
 * normaliza (sin esquema ni barra final) porque el SDK lo espera así.
 */
export function readAuth0Config(env: Env): Auth0Config {
  const value = (key: string) => {
    const raw = env[key];
    return typeof raw === 'string' ? raw.trim() : '';
  };
  const missing = Object.values(REQUIRED).filter((key) => !value(key));
  if (missing.length > 0) throw new Auth0ConfigError(missing);
  return {
    domain: value(REQUIRED.domain).replace(/^https?:\/\//, '').replace(/\/+$/, ''),
    clientId: value(REQUIRED.clientId),
    audience: value(REQUIRED.audience),
  };
}
