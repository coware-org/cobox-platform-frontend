# Design — ux-foundations

> **BORRADOR (2026-11-30).** Acompaña a `requirements.md`. Las decisiones abiertas [D1]–[D4] están al final de ese archivo. Aquí se diseña con la opción recomendada de cada una y se indica qué cambia si se elige la alternativa.

## Principios

1. **Un dato que no tenemos no es un cero.** Todo valor que se pinta viene de un `Measured<T>` o de un `QueryView` (R5). Los componentes no reciben `number | undefined`: reciben "valor", "no medido con motivo" o "no aplica con motivo".
2. **Una sola fuente para cada decisión visual.** El color sale de un token; la etiqueta de un estado, del mapa de estados; una fecha, de `format.ts`; un nombre, de `useEntityName`. Si una pantalla necesita algo que no está, se añade a la fuente, no a la pantalla.
3. **El color nunca va solo.** Cada tono lleva su forma (icono) y su texto. Los contrastes se calculan en un test, no a ojo.
4. **El estado de la vista vive en la URL.** Si el gestor no puede recargar, compartir o volver atrás sin perder el sitio, la pantalla no está terminada.
5. **Nombres humanos, nunca IDs.** Placa, nombre, título y dirección. El ID solo va en "Detalles técnicos".
6. **Migración por pantallas, sin big-bang.** Primero las primitivas con sus tests; después una pantalla por PR, que borra lo que sustituye. El despacho (paso 3) puede empezar en cuanto exista el núcleo.
7. **Nada nuevo en runtime.** Sin shadcn ni librerías de UI: React 19, Tailwind 4, `@tanstack/react-table` 8 y `lucide-react`, que ya están instalados. Si se aprueba [D1], `axe-core` y `jsdom` entran solo como `devDependencies`.

## Estructura de archivos

```
src/styles/index.css              @import 'tailwindcss' + @theme (tokens, R1)
src/lib/tokens.ts                 los mismos valores como datos, para el test de contraste
src/lib/measured.ts               Measured<T> (movido desde aiAnalysis.ts, que lo reexporta)
src/lib/format.ts                 formateadores únicos (R4)
src/lib/queryView.ts              QueryView<T> + queryView() (R5)
src/lib/urlState.ts               useUrlState + códecs (R10)
src/lib/domain/statuses.ts        mapa dominio → valor → {label, tone, order} (R2)
src/lib/domain/glossary.ts        términos, tipos (incidente, OT), Rekognition (R3)
src/lib/domain/entities.ts        EntityKind, entityHref(), useEntityName() (R11)
src/lib/errors/                   catálogo de códigos por servicio + apiErrorMessage (R9)
src/components/ui/                todas las primitivas (decisión del usuario)
  status-badge.tsx  kpi-card.tsx  page-header.tsx  empty-state.tsx  data-boundary.tsx
  data-table.tsx    dialog.tsx    drawer.tsx       confirm-dialog.tsx  form-field.tsx
  detail-list.tsx   toast.tsx     api-error-state.tsx  entity-link.tsx  entity-select.tsx
  stale-notice.tsx  degraded-notice.tsx  (más button, card, input, select, skeleton, que ya existen)
scripts/check-copy.mjs            grep de palabras sin tilde en literales (R3.5)
```

`src/components/common` y `src/components/shared` se vacían durante la migración:
- `PageHeader`, `EmptyState`, `DetailDrawer` y `SeverityBadge` pasan a `ui`;
- `ApiErrorState` y `TablePagination` pasan a `ui`, y `TablePagination` se absorbe en `DataTable`.

Mientras dure la migración, sus rutas antiguas reexportan desde `ui`, y el PR de cierre las borra. `utils/smartvisionLabels.ts` y `features/incidents/labels.ts` mantienen sus funciones públicas, que delegan en `lib/domain`, para no tocar `AiAnalysisCard` más de lo necesario.

## Tokens (R1)

### Color: base

Ratios calculados con la luminancia relativa de WCAG 2.x (mismo método que 01 §6). Fondos: tarjeta `#FFFFFF` (W), página `#F8FAFC` (P) y superficie apagada `#F2F4F7` (M).

| Token (`--color-…`) | Hex | Uso | Ratio | Umbral |
|---|---|---|---|---|
| `canvas` | `#F8FAFC` | Fondo de la página | — | — |
| `surface` | `#FFFFFF` | Tarjeta, panel, diálogo | — | — |
| `surface-muted` | `#F2F4F7` | Cabecera de tabla, fila seleccionada, bloque de código | — | — |
| `text` | `#0F172A` | Texto principal | 17,85 W · 17,06 P · 16,20 M | ≥ 4,5 |
| `text-muted` | `#475467` | Texto secundario, leyendas, cabeceras de tabla | 7,69 W · 7,35 P · 6,98 M | ≥ 4,5 |
| `border` | `#E2E8F0` | Separadores y bordes de tarjeta (decorativos) | 1,23 W | decorativo |
| `border-control` | `#7B8798` | Borde de input, select y checkbox (identifica el control) | 3,65 W · 3,48 P | ≥ 3 (1.4.11) |
| `brand` | `#0F766E` | Botón primario y entrada activa del menú (texto blanco encima) | 5,47 con blanco · 5,23 P · 4,97 M | ≥ 4,5 |
| `brand-hover` | `#0B5F59` | Hover del primario | 7,51 con blanco | ≥ 4,5 |
| `brand-subtle` | `#DFF6F1` | Hover del menú (texto `brand` encima) | 4,85 con `brand` | ≥ 4,5 |
| `focus` | `#0F766E` | Anillo `focus-visible` de 2 px con 2 px de separación | 5,47 W · 5,23 P | ≥ 3 (2.4.11) |

Se retira `#64748B` como color de texto secundario. Hoy da 4,55 sobre la página, justo en el límite, y 4,32 sobre `surface-muted`, que no pasa. Lo sustituye `text-muted`.

El botón `danger` deja de usar `#EF4444` (3,76:1 como texto) y pasa a `status-critical-fg` (6,57:1). Así se corrige `ui/button.tsx:14`.

### Color: estados

Valores de 01 §6. `fg` es texto e icono, `fill` es una marca no textual (segmento, punto, borde de KPI con umbral), `bg` es el fondo del chip o badge y `border` es el borde del badge (decorativo: el badge ya lleva texto e icono).

| Tono | `fg` | ratio W / P / su `bg` | `fill` | ratio W / P | `bg` | `border` | Icono (lucide) | Ejemplos |
|---|---|---|---|---|---|---|---|---|
| `critical` | `#B42318` | 6,57 / 6,28 / 6,05 | `#D92D20` | 4,83 / 4,62 | `#FEF3F2` | `#FECDCA` | `OctagonAlert` | Severidad Crítica, Fuera de servicio, Escalado, Fraude sospechado |
| `warning` | `#B54708` | 5,43 / 5,19 / 5,20 | `#DC6803` | 3,49 / 3,33 | `#FFFAEB` | `#FEDF89` | `TriangleAlert` | Severidad Alta, Abierta, En mantenimiento, Requiere revisión |
| `info` | `#175CD3` | 5,99 / 5,72 / 5,57 | `#1570EF` | 4,57 / 4,37 | `#EFF8FF` | `#B2DDFF` | `CircleDot` | Severidad Media, En curso, En ruta, Lista para despacho |
| `ok` | `#067647` | 5,69 / 5,44 / 5,40 | `#079455` | 3,91 / 3,73 | `#ECFDF3` | `#ABEFC6` | `CircleCheck` | Resuelta, Entregada, Operativo, Disponible |
| `neutral` | `#475467` | 7,69 / 7,35 / 6,98 | `#667085` | 4,97 / 4,75 | `#F2F4F7` | `#D0D5DD` | `Circle` | Severidad Baja, Planificada, Cancelada, Cerrado |
| `unavailable` | `#475467` | 7,69 / 7,35 / 7,36 | `#667085` (borde discontinuo) + rayado `#98A2B3` (2,58, decorativo) | 4,97 / 4,75 | `#F9FAFB` | `#98A2B3` discontinuo | `CircleSlash` | "No disponible", "Sin dato", Validación incompleta |

**Cambio respecto a 01 §6.** `info` usa `CircleDot` en lugar de `Info`: en un badge de estado ("En curso") la "i" se lee como "más información". `Info` se reserva para los avisos.

**Daltonismo.**
- Con una simulación de deuteranopía (Machado 2009, severidad 1), los `fill` de `critical` y `warning` quedan a ΔE76 ≈ 13, y con protanopía `critical` y `ok` quedan a ≈ 19. Los demás pares quedan por encima de 25.
- Por eso la forma y el texto son obligatorios (R1.3). En las barras segmentadas del paso 4 se añaden el orden fijo (R2.6) y la etiqueta en el chip.
- El script de la simulación va junto al test de contraste (`tests/ux-tokens.test.ts`), solo como informe: no falla.

**Oscuro (no se implementa, R1.6).** Valores de 01 §6 contra `#1E293B`/`#0F172A`:

| Tono | `fg` | `fill` | `bg` |
|---|---|---|---|
| critical | `#FDA29B` | `#F97066` | `#55160C` |
| warning | `#FEC84B` | `#FDB022` | `#4E1D09` |
| ok | `#75E0A7` | `#47CD89` | `#053321` |
| info | `#84CAFF` | `#53B1FD` | `#102A56` |
| neutral | `#CBD5E1` | `#94A3B8` | `#334155` |

### `@theme` (extracto)

```css
@import 'tailwindcss';

@theme {
  --font-sans: system-ui, 'Segoe UI', Roboto, sans-serif;

  --color-canvas: #F8FAFC;
  --color-surface: #FFFFFF;
  --color-surface-muted: #F2F4F7;
  --color-text: #0F172A;
  --color-text-muted: #475467;
  --color-border: #E2E8F0;
  --color-border-control: #7B8798;
  --color-brand: #0F766E;
  --color-brand-hover: #0B5F59;
  --color-brand-subtle: #DFF6F1;
  --color-focus: #0F766E;

  --color-status-critical-fg: #B42318;
  --color-status-critical-fill: #D92D20;
  --color-status-critical-bg: #FEF3F2;
  --color-status-critical-border: #FECDCA;
  /* … warning, info, ok, neutral, unavailable con el mismo patrón … */
}
```

Tailwind 4 genera las utilidades a partir del nombre: `text-status-critical-fg`, `bg-status-ok-bg`, `border-border-control`, `outline-focus`. `src/lib/tokens.ts` exporta los mismos valores como objeto. Un test comprueba que el CSS y el objeto coinciden: lee `index.css` y compara cada `--color-*`.

### Tipografía

| Rol | Clases | Tamaño / interlínea | Uso |
|---|---|---|---|
| Título de página | `text-2xl font-semibold text-text` | 24/32 | `h1` de `PageHeader`; un solo tamaño (hoy conviven 2xl y 3xl, U35) |
| Título de sección | `text-base font-semibold` | 16/24 | `h2` de tarjeta, panel y `Drawer` |
| Etiqueta | `text-sm font-medium` | 14/20 | Etiqueta de campo y título de KPI |
| Cuerpo | `text-sm` | 14/20 | Texto y celdas |
| Leyenda | `text-xs text-text-muted` | 12/16 | Ayuda, meta y badges; **mínimo** (nada por debajo de 12 px) |
| Cifra de KPI | `text-3xl font-semibold tabular-nums` | 30/36 | Valor del KPI |
| Números en tablas | `tabular-nums` | — | Columnas numéricas, alineadas a la derecha |

Las cabeceras de tabla van en sentence case, `text-xs font-medium text-text-muted`, sin MAYÚSCULAS. Hoy Órdenes y Vehículos las ponen en mayúsculas y otras pantallas en Title Case (`05` §4.1).

### Espaciado, radios y elevación

Base de 4 px (`--spacing` por defecto de Tailwind). Usos fijos:

| Uso | Valor |
|---|---|
| Padding de página | `p-6` (24) por debajo de 1280 px; `xl:p-8` (32) |
| Separación entre bloques de página | `gap-6` (24) |
| Padding de tarjeta, KPI y celdas de panel | `p-4` (16); panel y `Drawer` `p-5` (20) |
| Separación entre campos de formulario | `gap-4` (16) |
| Separación entre elementos en línea (icono + texto, botones) | `gap-2` (8) |
| Radio | `rounded-lg` (8 px) en tarjetas, controles y diálogos; `rounded-full` en badges y chips |
| Elevación | Tarjeta: solo borde. Overlays (`Dialog`, `Drawer`, toast): `shadow-xl` |
| Alto de control | `h-10` (40), `h-9` en densidad compacta; el área táctil nunca baja de 24×24 (WCAG 2.5.8) |

## Mapa de estados (R2)

```ts
// src/lib/domain/statuses.ts
export type Tone = 'critical' | 'warning' | 'info' | 'ok' | 'neutral' | 'unavailable';
export type StatusDomain =
  | 'incident.status' | 'incident.severity' | 'incident.source'
  | 'alert.status' | 'alert.severity' | 'analysis.status'
  | 'route.status' | 'order.status' | 'vehicle.status' | 'driver.status'
  | 'maintenance.status' | 'maintenance.priority'
  | 'report.run' | 'ticket.status' | 'ticket.priority';
export type StatusSpec = { label: string; tone: Tone; order: number; description?: string };

export function statusSpec(domain: StatusDomain, value: string | null | undefined): StatusSpec;
// null o '' → { label: 'Sin dato', tone: 'unavailable', order: 999 }
// desconocido → { label: `Desconocido (${value})`, tone: 'neutral', order: 998 }, más un console.warn en dev
export function statusOrder(domain: StatusDomain): string[]; // orden semántico para ordenar y para el paso 4
```

| Dominio | Valores → etiqueta · tono (en su orden semántico) |
|---|---|
| Severidad (`incident.severity`, `alert.severity`, `maintenance.priority`, `ticket.priority`) — **[D2]** | CRITICAL Crítica · critical → HIGH Alta · warning → MEDIUM Media · info → LOW Baja · neutral |
| `incident.status` | OPEN Abierto · warning → ESCALATED Escalado · critical → IN_PROGRESS En curso · info → RESOLVED Resuelto · ok → CLOSED Cerrado · neutral |
| `incident.source` | AI_ALERT Alerta IA · DRIVER Conductor · MANUAL Gestor (todos neutral) |
| `alert.status` | OPEN Abierta · warning → ACKNOWLEDGED Reconocida · info → RESOLVED Resuelta · ok |
| `analysis.status` ("el análisis": masculino; hoy sale "Completada/Fallida", `smartvisionLabels.ts:280-289`) | FRAUD_SUSPECTED Fraude sospechado · critical → REVIEW_REQUIRED Requiere revisión · warning → RECAPTURE_REQUIRED Requiere nueva captura · warning → DEGRADED Validación incompleta · unavailable → FAILED Fallido · unavailable → PROCESSING En análisis · info → PENDING Pendiente · neutral → COMPLETED Completado · ok |
| `route.status` | IN_PROGRESS En curso · info → PLANNED Planificada · neutral → COMPLETED Completada · ok → CANCELLED Cancelada · neutral |
| `order.status` | RECEIVED Recibida · neutral → PROCESSING En preparación · neutral → READY_FOR_DISPATCH Lista para despacho · info → IN_TRANSIT En tránsito · info → DELIVERED Entregada · ok → CANCELLED Cancelada · neutral |
| `vehicle.status` | OUT_OF_SERVICE Fuera de servicio · critical → IN_MAINTENANCE En mantenimiento · warning → ON_ROUTE En ruta · info → OPERATIONAL Operativo · ok |
| `driver.status` | UNAVAILABLE No disponible · neutral → ON_BREAK En descanso · neutral → ON_ROUTE En ruta · info → AVAILABLE Disponible · ok. Los valores legacy del tipo del frontend (`ASSIGNED`, `OFFLINE`, `features/drivers/types/index.ts:1-7`) no existen en fleet y caen en "Desconocido" |
| `maintenance.status` (la OT: femenino) | OPEN Abierta · warning → SCHEDULED Programada · info → IN_PROGRESS En curso · info → COMPLETED Completada · ok → CANCELLED Cancelada · neutral |
| `report.run` | PENDING En preparación · info → COMPLETED Listo · ok → FAILED Fallido · warning |
| `ticket.status` | OPEN Abierto · warning → IN_PROGRESS En curso · info → RESOLVED Resuelto · ok → CLOSED Cerrado · neutral |

Los textos de esta tabla son el glosario de `05` §5.1 aplicado. Cambiar uno es cambiar el glosario, y se hace aquí.

Un test recorre todos los valores de los tipos TypeScript de cada dominio y exige que estén en el mapa. Así, un enum nuevo del backend sin etiqueta rompe el test, no la pantalla.

## Glosario y copy (R3)

- `glossary.ts` exporta:
  - `TERMS`: incidente, orden, OT, plan de mantenimiento, responsable…;
  - `incidentTypeLabel`, sobre la lista de la app más `SMARTVISION_*`. Las etiquetas son Accidente, Retraso, Daño, Pérdida, Robo, Tráfico, Clima, Falla mecánica y Otro, alineadas con `cobox-platform-mobile/lib/shared/enums/incident_type.dart:4-8`;
  - `maintenanceTypeLabel`: Preventivo, Correctivo, Predictivo;
  - `visionLabel`: una lista cerrada de unas 40 etiquetas de Rekognition frecuentes en el seed y en el dominio (Package → Paquete, Box → Caja, Door → Puerta, Car → Auto, Road → Pista, Flood → Inundación…). Fuera de la lista sale "Etiqueta: X".
- `scripts/check-copy.mjs`:
  - recorre `src/**/*.{ts,tsx}` y extrae los literales de cadena y el texto JSX con una expresión simple (comillas y texto entre `>` y `<`);
  - busca las palabras sin tilde de `05` §5.3, como palabra completa e ignorando mayúsculas: vehiculo, ordenes, programacion, analisis, gestion, configuracion, tecnico, odometro, razon, critica, averia, inspeccion, dias, ultima, categoria, informacion, sesion, aun, todavia…;
  - admite `// copy-ok` para un falso positivo (por ejemplo un identificador de API dentro de una cadena).

  `npm test` lo ejecuta mediante un test que lanza el script. Mientras dure la migración, la lista de archivos ya migrados está en el propio script y el grep global se activa en el PR de cierre.

## Formato (R4)

```ts
// src/lib/format.ts — todo con Intl es-PE y timeZone 'America/Lima'
formatDateTime(iso: string | null | undefined): string   // "30 nov 2026, 15:12" · null → "—"
formatDate(iso): string                                  // "30 nov 2026"
formatTime(iso): string                                  // "15:12"
formatRelative(iso, now = Date.now()): { text: string; title: string } // "hace 2 h" + absoluta
formatNumber(n: number | null, opts?): string            // "1,450" [D3]
formatMoney(amount: number | string | null, currency: string | null): string // "S/ 1,450.00"; currency null → "—"
formatWeight(kg: number | null): string                  // "1,000 kg"
formatDistance(km: number | null): string                // "14,000 km"
formatPercent(ratio01: number | null): string            // "83 %"
```

- Las fechas pasan por el parser del fix (U01), que exige zona. `format.ts` no llama a `new Date(string)` directamente.
- El espacio entre el número y la unidad es un espacio fino sin salto (U+202F).
- Con la alternativa de [D3], solo cambian `formatNumber` y `formatMoney`, que construirían la cadena con `formatToParts`.

## Estados de datos (R5)

```ts
// src/lib/queryView.ts
export type QueryView<T> =
  | { status: 'loading' }
  | { status: 'offline'; data?: T; updatedAt?: number }          // fetchStatus === 'paused'
  | { status: 'error'; error: unknown; data?: T; updatedAt?: number }
  | { status: 'empty'; data: T; stale: boolean; degraded: DegradedSection[]; updatedAt: number }
  | { status: 'ok'; data: T; stale: boolean; degraded: DegradedSection[]; updatedAt: number };

export function queryView<T>(
  query: Pick<UseQueryResult<T>, 'status' | 'fetchStatus' | 'data' | 'error' | 'dataUpdatedAt' | 'isRefetchError'>,
  opts: { isEmpty: (data: T) => boolean; degraded?: (data: T) => DegradedSection[] },
): QueryView<T>;

export function measuredFrom<T, V>(view: QueryView<T>, pick: (d: T) => V | null | undefined,
  section?: string): Measured<V>; // ok + valor → value; degradado o null → not_measured con el motivo
```

Cómo se calcula cada estado:
- `pending` + `paused` → `offline`.
- `pending` + `fetching` → `loading`.
- `error` → `error`. React Query 5 conserva `data` si un refetch falla, así que el estado lleva los datos previos.
- `success` + `paused` → `ok` con `stale: true`.
- `success` → `empty` u `ok`, según `isEmpty`.

`stale` es verdadero si los datos tienen más de `staleTime` (30 s, `AppProviders.tsx:9`) y el último refetch falló o está en pausa.

```tsx
<DataBoundary
  view={view}
  what="incidentes"                       // para los textos: "No pudimos cargar los incidentes"
  skeleton={<IncidentsTableSkeleton />}   // misma geometría que la vista final
  empty={<EmptyState variant={hasFilters ? 'filtered' : 'clear'} … />}
  onRetry={query.refetch}
>
  {(data, { stale, degraded }) => …}
</DataBoundary>
```

`DataBoundary` pinta el aviso `StaleNotice` ("No se pudo actualizar · datos de hace 3 min · Reintentar", `role="status"`) y el `DegradedNotice`, que es `DashboardDegradedNotice` generalizado con un mapa de nombres de sección por pantalla. Las pantallas no reimplementan ninguno de los dos.

## Primitivas (API)

### `StatusBadge`
```ts
type StatusBadgeProps = { domain: StatusDomain; value: string | null | undefined; size?: 'sm' | 'md'; withIcon?: boolean /* true */ };
```
Lleva `bg` y `border` del tono, el texto en `fg` y el icono del tono con `aria-hidden`. El texto ya da el estado, así que no hace falta un `aria-label` aparte. `data-status={value}` se usa en los tests.

### `PageHeader`
```ts
type PageHeaderProps = { title: string; description?: string; actions?: ReactNode; meta?: ReactNode };
```
Renderiza `<header>`, con `<h1>` de un solo tamaño, la descripción en `text-muted`, las acciones a la derecha (que bajan debajo del título por debajo de 1024 px) y `meta` en línea con la descripción ("Datos de hace 12 s · ⟳").

### `KpiCard` y `KpiGrid`
```ts
type KpiCardProps = {
  id: string;                                   // data-kpi, para los tests de paridad del paso 4
  title: string;                                // 2 líneas como máximo (line-clamp-2) y title={title}
  value: Measured<number> | 'loading';
  format?: (n: number) => string;               // formatNumber por defecto
  tone?: Tone | ((n: number) => Tone);          // umbral → token; barra izquierda de 4 px en `fill` + icono del tono
  detail?: ReactNode;                           // "más antiguo: 3 d"
  delta?: { value: number; label: string; good: 'up' | 'down' };
  href?: string;                                // la tarjeta entera es un <Link> con un nombre accesible completo
  icon?: LucideIcon;
};
type KpiGridProps = { children: ReactNode; minItemWidth?: string /* '11rem' */ };
// grid-cols-[repeat(auto-fit,minmax(var(--kpi-min),1fr))]
```

Cómo se pinta cada valor:
- `not_measured`: "—" en `unavailable-fg`, borde discontinuo, el icono `CircleSlash`, "No disponible" y el motivo (`line-clamp-2`, con el texto completo en `title`).
- `not_applicable`: "No aplica" y el motivo.
- 0 con `tone` `ok`: "0" y "Nada pendiente", con check.

### `EmptyState`
```ts
type EmptyStateProps = {
  variant: 'clear' | 'no-data' | 'filtered' | 'unavailable';
  title?: string; description?: string;          // con textos por defecto según la variante
  action?: { label: string; onClick?: () => void; href?: string };
  reason?: string;                               // solo en 'unavailable'
  compact?: boolean;                             // una línea, para widgets y celdas de panel
};
```

### `DataTable`
```ts
type ColumnMeta = { label: string; priority?: 1 | 2 | 3; minWidth?: string; align?: 'start' | 'end'; sortable?: boolean };
type DataTableProps<T> = {
  caption: string;                               // nombre accesible (sr-only)
  view: QueryView<T[]>;                          // integra R5
  columns: ColumnDef<T, unknown>[];              // meta: ColumnMeta
  getRowId: (row: T) => string;
  sort?: { value: SortingState; onChange: (s: SortingState) => void };   // controlada por useUrlState
  pagination?: { pageIndex: number; pageSize: number; total?: number; onChange: (p) => void; mode: 'client' | 'server' };
  onRowOpen?: (row: T) => void;                  // la fila se enfoca con Tab y se abre con Enter
  rowHref?: (row: T) => string;
  selectedRowId?: string;                        // aria-selected y fondo surface-muted
  empty: ReactNode;
  density?: 'comfortable' | 'compact';
};
```

- Envuelve la tabla en `@container`. Las columnas de prioridad 3 llevan `@max-5xl:hidden` (contenedor < 64 rem ≈ 1024 px) y las de prioridad 2, `@max-4xl:hidden`. Las clases exactas se ajustan al medir.
- La cabecera es fija (`sticky top-0`).
- Una columna de acciones lleva `<span class="sr-only">Acciones</span>`.
- Al hacer refetch, `aria-busy="true"` y una barra fina de progreso en la cabecera; las filas no se tocan.
- Ordena en cliente con `getSortedRowModel`. Cuando el backend pagine, `mode: 'server'` delega en la consulta.

### `Dialog`, `ConfirmDialog` y `Drawer`
```ts
type DialogProps = {
  open: boolean; onClose: () => void; title: string;
  description?: string; size?: 'sm' | 'md' | 'lg';           // 28 / 36 / 48 rem; hoy todos 2xl (`ui/dialog.tsx:19`)
  footer?: ReactNode; role?: 'dialog' | 'alertdialog';
  initialFocus?: RefObject<HTMLElement>; children: ReactNode;
};
type ConfirmDialogProps = {
  open: boolean; onClose: () => void; onConfirm: (note?: string) => Promise<void> | void;
  title: string; body: ReactNode; confirmLabel: string; tone?: 'default' | 'danger';
  note?: { label: string; required: boolean; minLength?: number; maxLength?: number; help?: string };
  pending?: boolean;
};
type DrawerProps = {
  open: boolean; onClose: () => void;
  title: string;                                   // nombre humano del objeto (R8.2)
  subtitle?: ReactNode;                            // estado, fecha, enlaces
  width?: 'sm' | 'md' | 'lg';                      // 24 / 32 / 48 rem
  footer?: ReactNode; children: ReactNode;
};
```

- La API de `Dialog` es la de hoy más props opcionales, así que sus 23 usos siguen compilando.
- `Drawer` sustituye a `DetailDrawer` y a los 5 paneles copiados.
- Ambos llevan `role` y `aria-modal`, y usan `aria-labelledby` con un `useId`. El foco y Escape los da el hook del fix (resuelto en fix/utc-dates-profile-topbar), que no se reescribe.
- "Cerrar" se etiqueta siempre igual: "Cerrar". Hoy hay tres textos distintos (`05` §4.1).

### `FormField`, `Input`, `Select` y `DetailList`
```ts
type FormFieldProps = { label: string; help?: string; error?: string; required?: boolean;
  children: (ids: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode };
type SelectProps = SelectHTMLAttributes<HTMLSelectElement> &
  ({ 'aria-label': string } | { 'aria-labelledby': string } | { id: string } /* lo da FormField */);
type DetailListProps = { items: { label: string; value: ReactNode; hidden?: boolean }[]; columns?: 1 | 2 };
```

- El error sale debajo del control, en `critical-fg` con icono, y se enlaza con `aria-describedby`.
- `Select` sin nombre no compila: su tipo exige `aria-label`, `aria-labelledby` o el `id` que le pasa `FormField`.
- `DetailList` produce `<dl>`, con un `<div>` por par `<dt>` + `<dd>`.

### Toast
API sin cambios (`toast({ type, title, details })`), más un helper `toastError(error, fallback?)` que llama a `apiErrorMessage`.

- **Contenedor:** dos regiones vivas fijas, montadas desde el principio para que los lectores de pantalla las registren: una `role="status"` (éxito y advertencia) y otra `role="alert"` (error).
- **Duración:** `clamp(4 s + 60 ms × caracteres, 4 s, 10 s)`, en pausa con `:hover` o `:focus-within`.
- **Cierre:** botón "Cerrar".
- **Posición:** abajo a la derecha. Hoy sale arriba a la derecha (`ui/toast.tsx:41`) y tapa las acciones de la cabecera.

### Errores (R9)
```
src/lib/errors/catalog.ts     Record<code, (message, body) => string> por servicio:
                                ai-validation e incident (los de hoy, `apiError.ts:96-105`); fleet en el paso 3
src/lib/errors/apiError.ts    apiErrorMessage, apiErrorCode y conflictIncidentId (movidos; `utils/apiError.ts` reexporta)
```

Orden de resolución, como hoy:
1. el código reconocido;
2. el mensaje reconocido;
3. el mensaje 4xx del backend, **solo si no parece inglés**. Se considera inglés si casa con `/^[A-Z][a-z]+ [a-z]+ .*(status|cannot|not found|invalid)/i` o no contiene ninguna letra con tilde ni ninguna palabra frecuente del español;
4. el genérico por estado.

El punto 3 es nuevo. Evita "Cannot transition maintenance order status…" (U16) mientras maintenance-service no tenga códigos.

### Estado en la URL (R10)
```ts
const [state, setState] = useUrlState({
  status: enumList(['OPEN', 'ACKNOWLEDGED', 'RESOLVED'], { default: ['OPEN'] }),
  severity: enumList(['HIGH', 'MEDIUM', 'LOW']),
  q: text(),
  sort: sort(['severity', 'createdAt'], { default: 'severity:desc,createdAt:asc' }),
  page: int({ default: 1, min: 1 }),
});
setState({ status: ['RESOLVED'] });               // replace y página 1
const detail = useUrlDetail('alertId');           // { id, open(id) (push), close() (back o replace) }
```

`useUrlDetail` marca la entrada con `location.state.fromList = true` al hacer `push`. `close()` hace `navigate(-1)` si esa marca está, y si no, `replace` sin el parámetro. Así un enlace compartido o abierto desde otra pantalla no saca al gestor de la app al cerrar.

### Entidades (R11)
```ts
type EntityKind = 'vehicle' | 'driver' | 'route' | 'order' | 'alert' | 'incident' | 'evidence' | 'maintenanceOrder' | 'user';
entityHref(kind, id): string
// vehicle → /vehicles?vehicleId=  driver → /drivers?driverId=  route → /routes?routeId=  order → /orders?orderId=
// alert → /smartvision?alertId=   incident → /incidents?incidentId=  evidence → /evidence-analyses?evidenceId=
// maintenanceOrder → /maintenance?maintenanceOrderId=   user → sin enlace (solo nombre)
useEntityName(kind, id | subject): { name: string; secondary?: string; known: boolean }
<EntityLink kind id label?>   // usa useEntityName si no recibe label; subrayado al pasar el puntero, foco visible
<EntitySelect kind value onChange filter? label />   // combobox (input + listbox, ARIA 1.2), busca por nombre, placa o correo
```

Cada nombre se resuelve con consultas que ya existen y que la caché de react-query comparte (`['vehicles']`, `['drivers']`, `['users']`…):
- **vehículo:** `plate`, con el modelo como dato secundario;
- **conductor:** se cruza con `users` por correo (se mueve `buildDriverNameIndex` desde `reports/model/driverNames.ts` a `lib/domain`);
- **usuario:** por `id` o por `auth0Subject`;
- **`incident:<uuid>`:** "Incidente " + los 8 primeros caracteres, con enlace;
- **subject desconocido:** "Usuario sin perfil" en neutral, con el subject solo en `title`.

Las pantallas que todavía no se han migrado no reciben los parámetros nuevos (`?vehicleId=`…). Por eso cada PR de pantalla, además de migrarla, la hace leer su parámetro de detalle. `EntityLink` solo enlaza a pantallas que ya lo leen: hay una lista `ENTITY_ROUTES_READY` en `entities.ts`. Hasta que la pantalla de destino esté migrada, pinta el nombre sin enlace.

## Navegación propuesta (R12, [D4])

```
CoBox · SmartVision
─ HOY
    Dashboard                (→ "Atención" en el paso 4)
─ ATENDER
    Alertas IA               /smartvision            (antes "SmartVision IA")
    Evidencias               /evidence-analyses      (antes "Historial de Análisis")
    Incidentes               /incidents
─ PLANIFICAR Y DESPACHAR
    (Despacho                /dispatch               → se añade en el paso 3)
    Rutas                    /routes
    Órdenes                  /orders
─ FLOTA
    Vehículos                /vehicles
    Conductores              /drivers
    Mantenimiento            /maintenance
─ ANALIZAR
    Reportes                 /reports
──────────
Soporte · Perfil · Configuración · Cerrar sesión
```

- `config/navigation.ts` pasa a ser `navGroups: { id; label; items: { label; path; icon; match?: string[] }[] }[]`.
- Cada grupo se renderiza como `<nav aria-label="Principal">` con un `<h2>` por grupo en `text-xs text-text-muted` (sin MAYÚSCULAS forzadas) y su lista.
- **Entrada activa:** fondo `brand`, texto blanco, `aria-current="page"` y peso semibold. Ya no depende solo del color.
- **Layout:** `DashboardLayout` pasa a `grid grid-cols-[16rem_minmax(0,1fr)]`, y `main` lleva `min-w-0`.
- **Menú plegado (R12.6, prioridad baja):** por debajo de 1024 px pasa a 4 rem de iconos, con `aria-label` y tooltip, y un botón para desplegarlo.
- **Topbar:** sin cambios respecto a la que deje el fix.

## Estrategia de migración (R13)

Hay dos tipos de PR:
- **De primitivas:** traen tests y un solo consumidor.
- **De pantalla:** cada uno sustituye todo lo de su pantalla y borra lo que sustituye.

Orden pensado para:
1. que el núcleo esté listo para el despacho cuanto antes;
2. atacar primero lo que hoy engaña al gestor (U02, U08, U21);
3. no tocar dos veces la misma pantalla.

| PR | Pantalla / alcance | Hallazgos | Qué borra |
|---|---|---|---|
| 1 | Tokens, `lib/format`, `lib/measured`, `lib/domain/statuses` y `glossary`, `check-copy` (todavía sin cablear) | base de R1–R4 | — |
| 2 | `StatusBadge`, `PageHeader`, `KpiCard`, `EmptyState`, `queryView`/`DataBoundary`, avisos, toast, errores y `ApiErrorState` | R2.5, R5, R6, R9 | `ui/toast` (reescrito), `shared/ApiErrorState` (movido) |
| 3 | `Dialog`, `ConfirmDialog`, `Drawer`, `FormField`, `Select`/`Input` con nombre obligatorio, `DetailList` | R8 | `common/DetailDrawer` (reexporta) |
| 4 | `DataTable` + `useUrlState` + `useUrlDetail` + **Alertas IA** (SmartVision) | U08, U09, U11, U21, U30 | `StatsCard`, `AlertSeverityBadge`, `AlertStatusBadge` y el skeleton de refetch |
| 5 | Navegación agrupada y layout; entidades (`EntityLink`, `useEntityName`, `EntitySelect`) | R11, R12 | `sidebarItems` plano |
| — | **Núcleo listo: el paso 3 (despacho) puede empezar** | | |
| 6 | **Incidentes** | U02, U31, U38, U12 (alerta y evidencia del incidente) | Bloque KPI en línea, `IncidentSeverityBadge`, `IncidentStatusBadge`, `AssignResponsibleDialog` con ID |
| 7 | **Evidencias** (Historial) + `AiAnalysisCard` (jerarquía y copy) | U11, U12, U13 (filtros por ID) | `EvidenceAnalysisStatusBadge` |
| 8 | **Mantenimiento** (sin el modelo de OT: eso es el paso 5) | U02, U13, U16, U17 | 3 `MetricCard`, clases de badge en línea, panel de OT copiado, `formatMoney` local, `ChangeStatusDialog` |
| 9 | **Vehículos y Conductores** | U14, U12, U35 | `MetricCard` de Vehículos, `VehicleStatusBadge`, 2 paneles copiados, `src/modules/{vehicles,drivers}` |
| 10 | **Órdenes y Rutas** (solo como listas de consulta; el despacho las rehace) | U26, U27 (copy), U35 | `MetricCard` de Órdenes, `RouteStatusBadge`, panel en línea, `RouteDetailsPanel`, `src/modules/routes` |
| 11 | **Dashboard** (solo primitivas; el layout de atención es del paso 4) | U19, U02 | `DashboardKpiCard`, `DashboardStatusBadge`, `DashboardWidgetState`, `DashboardDegradedNotice`, `DashboardDetailsPanel`, `common/SeverityBadge` |
| 12 | **Reportes, Soporte, Perfil y Configuración** | U16, U24 (copy), U35 | `RunStatusBadge`, `StatisticCard`, 3 badges de soporte, `KpiGrid` local (reescrito sobre `KpiCard`) |
| 13 | Cierre: grep global de copy, hex y paleta cruda; borrar `components/common` y `shared`; axe y responsive en las 13 páginas; menú plegado (U29) si cabe | R3.5, R4.5, R13.4, R14 | Reexports temporales |

Cada PR de pantalla sigue la misma receta:
1. un fixture SSR de la página sin red, con 503 y con datos (antes de tocarla, para fijar el comportamiento esperado);
2. las primitivas;
3. el parámetro de detalle en la URL;
4. los textos del glosario;
5. el grep, axe y el responsive anotados en el PR.

## Pruebas (R14)

Todas con `node:test`, como hoy, sin runner nuevo.

| Test | Qué comprueba |
|---|---|
| `tests/ux-tokens.test.ts` | `tokens.ts` = `@theme`. Cada `fg` ≥ 4,5 contra W, P y su `bg`; `text` y `text-muted` ≥ 4,5 contra W, P y M; `fill`, `border-control` y `focus` ≥ 3 contra W y P. Imprime el informe de daltonismo |
| `tests/ux-statuses.test.ts` | Cada valor de cada tipo de dominio está en el mapa. Desconocido → "Desconocido (X)". Null → "Sin dato". La severidad es igual en los 4 dominios ([D2]) |
| `tests/ux-format.test.ts` | Zona Lima fija aunque `TZ=UTC` (el test se lanza con `TZ=Asia/Tokyo`). Formato de 24 h sin segundos. "—" con null. Moneda con símbolo. Una fecha sin zona falla (test del fix, que se conserva) |
| `tests/ux-query-view.test.ts` | Tabla de verdad `status × fetchStatus × data × isEmpty × degraded` → `QueryView`; `measuredFrom` nunca devuelve 0 si no hay `ok` |
| `tests/ux-primitives-ui.test.mjs` | SSR de cada primitiva en cada estado: `KpiCard` con `value`, `not_measured`, `not_applicable`, `loading` y 0 `ok`; `EmptyState` × 4; `DataTable` en `loading`, `empty`, `ok`, `ok` con refetch (filas intactas y `aria-busy`), `offline` sin datos y `error` con datos; `Dialog`/`Drawer` con `role`, `aria-modal` y `aria-labelledby` válidos; `FormField` con `aria-describedby` y `aria-invalid`; `DetailList` sin `dt`/`dd` sueltos |
| `tests/ux-url-state.test.ts` | Los códecs (ida y vuelta, valor desconocido ignorado, el valor por defecto no se escribe) y `useUrlDetail` (push y close → back o replace), con `MemoryRouter` en SSR |
| `tests/ux-entities.test.ts` | Nombre de un conductor sin usuario → correo; subject → nombre; `incident:…` → "Incidente xxxxxxxx"; nunca "#-" ni un subject a la vista |
| `tests/ux-<pantalla>-states.test.mjs` | Uno por PR de pantalla: sin red, 503 y degradado → ningún `>0<` en KPI ni "No hay" en la lista; con datos → los `data-kpi` coinciden con el fixture |
| `tests/ux-axe.test.mjs` *(si [D1])* | `axe.run` con jsdom sobre el HTML SSR de los fixtures anteriores, con las reglas wcag2a/aa, 21a/aa, 22aa y best-practice; falla con `critical` o `serious`. Sin `color-contrast` (jsdom no calcula estilos) |
| `tests/ux-copy.test.ts` | Ejecuta `scripts/check-copy.mjs` sobre los archivos migrados (sobre todo `src/` desde el PR 13) |

**Fuera de CI, en cada PR de pantalla y al cierre.** Con Chrome DevTools sobre el preview de Vercel y el seed de dev:
- axe-core 4.10.2 inyectado, como en `05` §4.3;
- emulación a 1024, 1280, 1440 y 1920 con este script, que debe devolver `[]`:

  ```js
  [...document.querySelectorAll('main, main *')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible').map(e => e.className)
  ```

  Además, `document.scrollingElement.scrollWidth === innerWidth`;
- teclado: Tab, Escape y Enter en un diálogo, en un drawer y en una fila.

El resultado se pega en la descripción del PR.

**Prueba con un gestor (hito del paso 2).** Se sigue el guion de `05` §9 completo, con dataset recién sembrado, y se registra como línea base. Este paso se juzga por:
- T4 en ≤ 3 clics;
- T10 conservando el filtro;
- cero dudas "¿cero o no sé?" en los números;
- la comprensión de los nombres (sin correos, IDs ni subjects).

La prueba de 5 s y T5–T8 dependen de los pasos 3–5. Aquí solo se registra su valor de partida y el SUS.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| El fix de foco y fechas no se fusiona a tiempo | El PR 1 usa el parser del fix y el PR 3 usa su hook. Si se retrasan, los PRs 1 y 2 avanzan con una interfaz temporal (`parseInstant` declarado y un adaptador) y el PR 3 espera. No se duplica el trabajo del fix |
| Choque de merges con el paso 3 en `RoutesPage`/`OrdersPage` | Las rutas y órdenes se migran al final (PR 10) y solo como consulta. El despacho vive en `/dispatch`. Si el paso 3 toca esas pantallas antes, el PR 10 se rebasa sobre él |
| `GET /api/v1/users` es pesado o no está permitido para algún rol | `useEntityName` descarga los usuarios una sola vez (`staleTime` de 5 min). Si la petición falla, cae en el correo, nunca en el subject. Los nombres del BFF (BE-p) lo sustituyen sin cambiar la API |
| Reetiquetar estados confunde a los usuarios actuales ("En Progreso" → "En curso") | Los cambios salen del glosario de `05` §5.1. Se anuncian en la descripción del PR y se validan en la prueba con un gestor |
| Container queries de Tailwind 4 en el navegador del gestor | Las admiten Chrome y Edge 105+ y Safari 16+. Sin soporte, simplemente no se oculta ninguna columna: lo que queda es scroll dentro de la tabla, no un fallo |
| El heurístico de "mensaje en inglés" de R9.4 tiene falsos positivos o negativos | Solo actúa sobre 4xx sin código conocido. Su test lleva los mensajes reales de `05` §2 (U16) y unos cuantos en español |
| Alcance grande (13 PRs) | El núcleo (PRs 1–5) es lo único que bloquea el paso 3. Las pantallas pueden repartirse entre agentes en paralelo, porque cada PR toca una sola feature |
