type TokenGetter = () => Promise<string>;
type SessionExpiredHandler = () => void;

let tokenGetter: TokenGetter | null = null;
let sessionExpiredHandler: SessionExpiredHandler | null = null;
let sessionExpiredNotified = false;

/**
 * Códigos de auth0-spa-js que significan «la sesión ya no se puede renovar en silencio»: hay que
 * volver a iniciar sesión. `invalid_grant` aparece, por ejemplo, cuando la rotación de refresh token
 * detecta reutilización.
 */
const REAUTHENTICATION_ERRORS = new Set([
  'login_required',
  'consent_required',
  'interaction_required',
  'missing_refresh_token',
  'invalid_grant',
]);

export class AuthSessionExpiredError extends Error {
  constructor() {
    super('La sesión expiró. Vuelve a iniciar sesión.');
    this.name = 'AuthSessionExpiredError';
  }
}

export function requiresReauthentication(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { error: code } = error as { error?: unknown };
  return typeof code === 'string' && REAUTHENTICATION_ERRORS.has(code);
}

export function setAuthTokenGetter(getter: TokenGetter | null) {
  tokenGetter = getter;
  if (getter) sessionExpiredNotified = false;
}

export function setSessionExpiredHandler(handler: SessionExpiredHandler | null) {
  sessionExpiredHandler = handler;
}

/** Avisa una sola vez por sesión, para que varias peticiones en paralelo no disparen varios logins. */
export function notifySessionExpired() {
  if (sessionExpiredNotified || !sessionExpiredHandler) return;
  sessionExpiredNotified = true;
  sessionExpiredHandler();
}

/**
 * Token de acceso para la API, o `null` si no hay sesión.
 *
 * Antes cualquier error devolvía `null` y la petición salía sin `Authorization`, lo que terminaba en
 * un 401 que la UI mostraba como «error al cargar» indefinidamente. Ahora un error de sesión dispara
 * el re-login y la petición falla con {@link AuthSessionExpiredError}; cualquier otro error (red) se
 * propaga tal cual.
 */
export async function getAccessToken(): Promise<string | null> {
  if (!tokenGetter) return null;
  try {
    return await tokenGetter();
  } catch (error) {
    if (requiresReauthentication(error)) {
      notifySessionExpired();
      throw new AuthSessionExpiredError();
    }
    throw error;
  }
}

/** Solo para pruebas. */
export function resetAuthTokenStateForTests() {
  tokenGetter = null;
  sessionExpiredHandler = null;
  sessionExpiredNotified = false;
}
