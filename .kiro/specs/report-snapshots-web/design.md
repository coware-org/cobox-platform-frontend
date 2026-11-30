# Design Document

## Overview

La seccion Reportes pasa de leer contadores en vivo a mostrar **runs congelados** de report-service. La web no calcula ninguna cifra del negocio: agrupa, compara y formatea los valores `(periodOffset, metric, dims, value, unit)` de un run. Toda esa transformacion es logica pura (`src/features/reports/model/`) cubierta con `node:test`; los componentes React solo dibujan los view models que esa capa devuelve.

Dos rutas: `/reports` (listado, filtro por plantilla y "Generar reporte") y `/reports/:runId` (vista del run). Ambas quedan bajo el `RoleGuard` de `ROLE_MANAGER` existente.

## Architecture

```
ReportsPage ──useReportRuns/useReportTemplates──┐
  └ GenerateReportDialog ──useRequestReportRun──┤
ReportRunPage ──useReportRun (polling)──────────┼── reportRunsService ── reportApiClient (/api/v1)
  ├ WeeklyOperationsView ─┐                     │
  ├ MonthlyServiceView  ──┼── model/* (puro) ───┘
  └ SystemAiView ─────────┘    └ useDriverNames ── driversService.getDrivers (fleet)
                                                  └ reportUsersService.getUsers (iam, fleetApi)
```

- **Servicios** (`services/reportRunsService.ts`): `listTemplates`, `listRuns(template?)`, `requestRun(template, periodStart)`, `getRun(id)`. Mapean el recurso del backend a tipos de UI; los ids pasan a `string` (convencion del proyecto). Reutilizan `reportApiClient`, que ya apunta a `/api/v1` del mismo origen.
- **Nombres de conductor** (`services/reportUsersService.ts` + `driversService` existente): dos consultas cacheadas 5 minutos con React Query. Si fallan, el indice queda vacio y la vista usa "Conductor #id" (requisito 4.6).
- **Hooks**: `useReportTemplates`, `useReportRuns(template)`, `useReportRun(id)` con `refetchInterval` de 3 s mientras el run este `PENDING` y no hayan pasado 2 minutos desde `requestedAt`, `useRequestReportRun` (mutacion que invalida el listado), `useDriverNames`.

## Components and Interfaces

### Modelo puro (`src/features/reports/model/`)

| Modulo | Funciones | Notas |
|---|---|---|
| `periods.ts` | `closedPeriods(periodType, today, count)`, `formatPeriod(start, endExclusive)`, `periodLabel` | Semanas inician en lunes y meses el dia 1; `today` es la fecha local; el periodo que contiene `today` no se ofrece. Fechas como `YYYY-MM-DD` sin zona para no depender del huso del navegador. |
| `values.ts` | `indexValues(values)`, `metricValue(index, metric, offset, dims?)`, `dimensionRows(index, metric, dimKey, offset)` | Clave canonica de dims con claves ordenadas. `undefined` = la fila no vino; `null` = vino nula ("No disponible"). |
| `delta.ts` | `computeDelta(current, previous, unit)` | `pct` → diferencia en puntos; resto → absoluta y relativa (relativa `null` si la base es 0). Cualquier lado nulo o ausente → sin delta. |
| `format.ts` | `formatValue(value, unit)`, `formatDelta(delta, unit)` | `es-PE`; `pct` 2 decimales + "%", `hours` 1 decimal + " h", `seconds` 2 decimales + " s", `count` entero con miles; nulo → "No disponible". |
| `versions.ts` | `latestCompletedByPeriod(runs)`, `versionInfo(run, runs)` | Vigente = el COMPLETED de mayor id por `template + periodStart`. |
| `driverNames.ts` | `buildDriverNameIndex(drivers, users)`, `driverLabel(id, index)` | Cruce por email en minusculas; nombre = `firstName lastName` recortado; si vacio, email; si no hay conductor, "Conductor #id". |
| `templates.ts` | `buildWeeklyOperations(values)`, `buildMonthlyService(values)`, `buildSystemAi(values)` | Devuelven view models: lista de KPIs `{key, label, value, unit, delta}`, desgloses `{label, value}[]`, filas de conductor y serie de tendencia. Etiquetas en espanol aqui (sin i18n). |

Etiquetas de severidad, estado, veredicto y origen de captura: mapa local con respaldo al codigo en mayusculas formateado ("SIN_VEREDICTO" → "Sin veredicto").

### Componentes (`src/features/reports/components/`)

- `RunStatusBadge`: Pendiente, Completado, Fallido.
- `ReportRunsTable`: plantilla, periodo, origen, estado, generado y marca "Vigente" o "Reemplazado".
- `GenerateReportDialog`: `Select` de plantilla y de periodo (de `closedPeriods`); boton deshabilitado durante la mutacion; muestra 400 sin reintentar.
- `ReportHeader`: titulo, periodo, generado, datos al, avisos de antiguedad y de version (enlace a la anterior o a la vigente).
- `KpiGrid` y `KpiTile`: valor, unidad y delta con color (verde mejora, rojo empeora; el sentido "mejor" lo define cada KPI en `templates.ts`, por ejemplo menos cancelados es mejor).
- `BreakdownChart`: barras horizontales con recharts (patron de `DashboardStatusChart`).
- `TrendChart`: lineas de los 3 meses para las dos tasas.
- `DriverTable`: ordenable por columna, por defecto entregas descendente; nombre via `driverLabel`.
- Vistas: `WeeklyOperationsView`, `MonthlyServiceView` (con la explicacion de la regla de puntualidad) y `SystemAiView`.

### Paginas

- `ReportsPage` (reemplaza la actual): cabecera, filtro, tabla, estado vacio (requisito 1.5) y dialogo de generacion. Al completar el run pedido navega a `/reports/:id`.
- `ReportRunPage`: carga el run; `PENDING` muestra progreso y `FAILED` el motivo; `COMPLETED` elige la vista por `template`; 404 vuelve al listado con aviso.

## Data Models

```ts
type ReportTemplateCode = 'WEEKLY_OPERATIONS' | 'MONTHLY_SERVICE' | 'MONTHLY_SYSTEM_AI';
type ReportRunStatus = 'PENDING' | 'COMPLETED' | 'FAILED';
type ReportUnit = 'count' | 'pct' | 'hours' | 'seconds';

type ReportTemplate = { code: ReportTemplateCode; title: string; periodType: 'WEEK' | 'MONTH'; previousPeriods: number };
type ReportRun = {
  id: string; template: ReportTemplateCode; title: string; periodStart: string; periodEnd: string;
  trigger: 'SCHEDULED' | 'ON_DEMAND'; status: ReportRunStatus; requestedAt: string; completedAt: string | null;
  dataBuiltAt: string | null; dataStaleWarning: boolean; valueCount: number | null;
  supersedesRunId: string | null; failureReason: string | null;
};
type ReportValue = {
  periodOffset: number; periodStart: string; periodEnd: string; metric: string;
  dims: Record<string, string | number>; value: number | null; unit: ReportUnit;
};
```

`value` llega como numero JSON (BigDecimal serializado) y se mantiene `number | null`; los valores del negocio son enteros pequenos o tasas con 2 decimales, sin riesgo de precision.

## Error Handling

| Caso | Comportamiento |
|---|---|
| 400 al generar | Mensaje del backend en el dialogo; sin reintento (2.6). |
| Run FAILED | Motivo de `failureReason` en la pagina y en el listado (2.5). |
| 403 | `ApiErrorState` con "Esta seccion es solo para gestion" (8.1). |
| Red o 5xx | `ApiErrorState` con reintentar (8.2). |
| 404 del run | Aviso y vuelta a `/reports` (8.3). |
| Fallo de drivers o users | Solo afecta a los nombres: "Conductor #id" (4.6). |
| Polling mas de 2 min | Se detiene y avisa que seguira generandose (2.7). |

## Testing Strategy

- `tests/report-snapshots.test.ts` (`node:test`) sobre `model/*`: periodos cerrados (incluido el cambio de ano y la semana que cruza meses), indexado con dims en distinto orden de claves, valor nulo frente a ausente, delta con base 0 y en puntos para `pct`, formato por unidad, version vigente con varias regeneraciones y FAILED intercalados, nombres (match sin mayusculas, sin nombre → email, sin conductor → "Conductor #id") y los tres builders con un run de fixture.
- `npm run lint` y `npm run build` sin errores nuevos.
- Se retira el codigo de las 6 pestanas (`useReportMetrics`, `ReportChart` y los metodos del servicio antiguo) para que el build pruebe que nada lo sigue usando.
