import { Link } from 'react-router-dom';
import type { MouseEventHandler } from 'react';
import { entityLinkHref, type EntityKind } from '@/lib/domain/entities';
import { useEntityName, type EntityName as ResolvedName } from '@/lib/domain/useEntityName';
import { FOCUS_RING } from './tone';

/**
 * Subrayado siempre (más marcado al pasar el puntero): dentro de un párrafo el color de marca no
 * se distingue lo bastante del texto (WCAG 1.4.1).
 */
const LINK = `rounded-sm font-medium text-brand underline decoration-brand/40 underline-offset-2 hover:text-brand-hover hover:decoration-brand ${FOCUS_RING}`;

export type EntityNameProps = {
  kind: EntityKind;
  id: string | number | null | undefined;
  /** Nombre que ya trae la respuesta (BFF): se usa tal cual y no se piden listas (R11.5). */
  label?: string | null;
  /** El correo o la ciudad debajo del nombre; si no, va en `title`. */
  showSecondary?: boolean;
  className?: string;
};

function Name({ resolved, href, showSecondary, className, onClick }: {
  resolved: ResolvedName;
  href: string | null;
  showSecondary?: boolean;
  className?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}) {
  if (resolved.loading && !resolved.known) {
    return (
      <span aria-busy="true" className={className}>
        <span className="sr-only">Cargando…</span>
        <span aria-hidden="true" className="inline-block h-3 w-20 animate-pulse rounded bg-surface-muted align-middle" />
      </span>
    );
  }
  const secondary = showSecondary && resolved.secondary ? (
    <span className="block text-xs text-text-muted">{resolved.secondary}</span>
  ) : null;
  // El `title` solo lleva el dato de apoyo: el subject de Auth0 no se enseña ni al pasar el puntero.
  const title = showSecondary ? undefined : resolved.secondary;
  const name = href ? (
    <Link to={href} title={title} className={LINK} onClick={onClick}>
      {resolved.name}
    </Link>
  ) : (
    <span title={title} className={resolved.known ? undefined : 'text-text-muted'}>
      {resolved.name}
    </span>
  );
  if (!secondary && !className) return name;
  return (
    <span className={className}>
      {name}
      {secondary}
    </span>
  );
}

/**
 * El nombre humano de un objeto o de quien actuó (`acknowledgedBy`, `resolvedBy`…), sin enlace
 * propio (ux-foundations R11.3). Un actor de sistema (`incident:<uuid>`) enlaza a su incidente.
 */
export function EntityName({ kind, id, label, showSecondary, className }: EntityNameProps) {
  const resolved = useEntityName(kind, id, { name: label });
  const href = resolved.link ? entityLinkHref(resolved.link.kind, resolved.link.id) : null;
  return <Name resolved={resolved} href={href} showSecondary={showSecondary} className={className} />;
}

/**
 * Una mención a un objeto que abre su detalle por la URL (ux-foundations R11.1). Si la pantalla
 * de destino todavía no lee su parámetro (`ENTITY_ROUTES_READY`), pinta el nombre sin enlace.
 */
export function EntityLink({ kind, id, label, showSecondary, className, onOpen }: EntityNameProps & {
  /** La lista actual abre el detalle sin perder sus filtros. */
  onOpen?: (id: string) => void;
}) {
  const resolved = useEntityName(kind, id, { name: label });
  const ref = id == null ? null : String(id);
  const href = entityLinkHref(kind, ref) ?? (resolved.link ? entityLinkHref(resolved.link.kind, resolved.link.id) : null);
  const openInList: MouseEventHandler<HTMLAnchorElement> | undefined = onOpen && ref ? (event) => {
    event.stopPropagation();
    if (event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    onOpen(ref);
  } : undefined;
  return <Name resolved={resolved} href={href} showSecondary={showSecondary} className={className} onClick={openInList} />;
}
