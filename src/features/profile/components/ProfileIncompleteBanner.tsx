import { Link, useLocation } from 'react-router-dom';
import { useIsProfileMissing } from '../hooks/useProfile';

/**
 * Aviso no bloqueante para el gestor sin perfil en iam (`GET /users/me` = 404). Sin perfil no se
 * le pueden asignar incidentes. En `/profile` no se muestra: esa pagina ya explica como crearlo.
 */
export function ProfileIncompleteBanner() {
  const missing = useIsProfileMissing();
  const { pathname } = useLocation();
  if (!missing || pathname === '/profile') return null;

  return (
    <div role="status" className="border-b border-amber-200 bg-amber-50 px-6 py-2 text-sm text-amber-900">
      Tu perfil de CoBox no está completo: sin él no se te pueden asignar incidentes.{' '}
      <Link to="/profile" className="font-medium underline">
        Completar perfil
      </Link>
    </div>
  );
}
