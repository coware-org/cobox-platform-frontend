/** `/` redirige según el rol y los registros pendientes (RootRedirect). */
export const DEFAULT_RETURN_TO = '/';

type LocationLike = { pathname?: unknown; search?: unknown; hash?: unknown };

/**
 * Ruta a la que volver tras iniciar sesión, tomada del `state.from` que dejan los guardas.
 *
 * Solo admite rutas internas: una ruta absoluta o `//host` convertiría el login en una redirección
 * abierta. Las rutas de `/auth` se descartan para no volver al propio login.
 */
export function returnToFromState(state: unknown): string {
  const from = (state && typeof state === 'object' ? (state as { from?: LocationLike }).from : undefined) ?? undefined;
  if (!from || typeof from.pathname !== 'string') return DEFAULT_RETURN_TO;
  const { pathname } = from;
  if (!pathname.startsWith('/') || pathname.startsWith('//') || pathname.startsWith('/auth')) return DEFAULT_RETURN_TO;
  const search = typeof from.search === 'string' ? from.search : '';
  const hash = typeof from.hash === 'string' ? from.hash : '';
  return `${pathname}${search}${hash}`;
}
