import { EntityLink, EntityName } from '@/components/ui';
import { alertActor } from '../services/alertDetailState';

/**
 * Quién reconoció, resolvió o reabrió una alerta: "Por Ana Rojas" o "Cerrada por el incidente
 * 9a4e1f72", nunca el subject (ux-foundations R11.3, U14). Lo usan el detalle de la alerta y el de
 * la evidencia.
 */
export function ActedBy({ value }: { value: string | null | undefined }) {
  const actor = alertActor(value);
  if (!actor) return null;
  return (
    <span className="block text-xs text-text-muted">
      {actor.kind === 'incident' ? (
        <>
          Cerrada por el incidente <EntityLink kind="incident" id={actor.id} label={actor.id.slice(0, 8)} />
        </>
      ) : (
        <>
          Por <EntityName kind="user" id={actor.ref} />
        </>
      )}
    </span>
  );
}
