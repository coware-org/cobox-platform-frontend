/**
 * Adónde lleva cada KPI del dashboard de atención (attention-dashboard R9): la lista de destino
 * con el filtro en la URL. Las URL son el contrato de la tabla de destinos del Design, escritas con
 * los códecs de `useUrlState` de cada pantalla (listas separadas por comas, `sort=campo:asc`);
 * `tests/attention-targets.test.mjs` abre cada una con su fixture y exige que muestre tantas filas
 * como cuenta el KPI.
 */

/** Los KPI en su orden fijo (Design, "orden"): primero lo que sale o ya está en la calle. */
export const ATTENTION_KPI_IDS = ['K1', 'K2', 'K9', 'K8', 'K4', 'K3', 'K5', 'K6'] as const;
export type AttentionKpiId = (typeof ATTENTION_KPI_IDS)[number];

/** Las pantallas de destino. `/routes` lo es de K1 y K9 hasta que exista `/dispatch` (paso 3). */
export type AttentionScreen = 'routes' | 'incidents' | 'maintenance' | 'smartvision';

export type AttentionTarget = { screen: AttentionScreen; href: string };

export const ATTENTION_TARGETS: Record<AttentionKpiId, AttentionTarget | null> = {
  K1: { screen: 'routes', href: '/routes?status=PLANNED,IN_PROGRESS&assignment=missing&departure=next2h&sort=scheduledStart:asc' },
  K2: { screen: 'incidents', href: '/incidents?status=OPEN,IN_PROGRESS,ESCALATED&severity=CRITICAL,HIGH&sort=reportedAt:asc' },
  K9: { screen: 'routes', href: '/routes?status=PLANNED,IN_PROGRESS&conflict=vehicleUnavailable&sort=scheduledStart:asc' },
  K8: { screen: 'routes', href: '/routes?status=IN_PROGRESS&late=true&sort=estimatedEnd:asc' },
  // Sin enlace hasta el paso 5: no hay lista de planes (U22). Sus filas enlazan al vehículo.
  K4: null,
  K3: { screen: 'incidents', href: '/incidents?status=OPEN,IN_PROGRESS,ESCALATED&responsible=none&sort=severity:desc,reportedAt:asc' },
  K5: {
    screen: 'maintenance',
    href: '/maintenance?status=OPEN,SCHEDULED,IN_PROGRESS&priority=CRITICAL,HIGH&sort=priority:desc,createdAt:asc',
  },
  K6: { screen: 'smartvision', href: '/smartvision?status=OPEN&sort=severity:desc,createdAt:asc' },
};

/**
 * Pantallas que ya leen todos los filtros que les llegan (R9.2, como `ENTITY_ROUTES_READY`). Una
 * pantalla que falte aquí deja sus KPI sin enlace: nunca se enlaza a una lista sin filtrar.
 */
export const ATTENTION_TARGETS_READY: ReadonlySet<AttentionScreen> = new Set<AttentionScreen>([
  'smartvision',
  'incidents',
  'maintenance',
  'routes',
]);

/** El enlace de un KPI, o `undefined` si no tiene destino o su pantalla aún no está lista. */
export function attentionHref(id: AttentionKpiId, ready: ReadonlySet<AttentionScreen> = ATTENTION_TARGETS_READY): string | undefined {
  const target = ATTENTION_TARGETS[id];
  return target && ready.has(target.screen) ? target.href : undefined;
}
