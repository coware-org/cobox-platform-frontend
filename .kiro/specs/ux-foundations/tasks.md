# Tasks — ux-foundations

> **Aprobado (2026-11-30)** con las recomendaciones de [D1]–[D4]. PR 1 implementado en `feat/ux-tokens-format-status`, PR 2 en `feat/ux-state-primitives`, PR 3 en `feat/ux-dialogs-forms`, PR 4 en `feat/ux-table-url-alerts`, PR 5 en `feat/ux-nav-entities` PR 6 en `feat/ux-incidents-page`, PR 7 en `feat/ux-evidence-page` PR 10 en `feat/ux-orders-routes`, PR 11 en `feat/ux-dashboard-primitives`, PR 12 en `feat/ux-reports-support-profile` y PR 13 en `refactor/ux-foundations-closure`. **Implementado (2026-11-30)**, salvo la tarea 57, descartada.

Cada tarea es al menos un commit atómico que compila y lleva sus tests en el mismo commit (`docs/commit-conventions.md`). Los PRs van contra `main` y se abren **en este orden**.

**Requisito previo:** `fix/utc-dates-profile-topbar` fusionado en `main`. Lo usan el PR 1 (el parser de fechas) y el PR 3 (el foco y Escape). Ver Riesgos en Design.

## Cobertura

| Requisito | PRs |
|---|---|
| R1 Tokens | 1, 13 |
| R2 Mapa de estados y `StatusBadge` | 1, 2, 4, 6–12 |
| R3 Glosario y copy | 1, 4, 6–13 |
| R4 Formato | 1, 6–13 |
| R5 Estados de datos | 2, 4, 6–12 |
| R6 `PageHeader`, `KpiCard`, `EmptyState` | 2, 4, 6–12 |
| R7 `DataTable` | 4, 6–10 |
| R8 Diálogos, `Drawer` y formularios | 3, 6–12 |
| R9 Toast y errores | 2, 6–12 |
| R10 Estado en la URL | 4, 6–11 |
| R11 Entidades | 5, 6–11 |
| R12 Navegación y layout | 5, 13 |
| R13 Migración incremental | 4, 6–13 |
| R14 Verificación | todos; cierre en 13 |

## PR 1 — Fundamentos sin cambio visible (`feat(ui)`)
- [x] 1. Tokens en el `@theme` de `src/styles/index.css` y el mismo objeto en `src/lib/tokens.ts`, con `tests/ux-tokens.test.ts`: paridad CSS ↔ objeto, ratios de R1.2 e informe de daltonismo (R1.1–R1.4).
- [x] 2. `src/lib/measured.ts` con `Measured<T>`, movido desde `aiAnalysis.ts`, que lo reexporta sin cambiar su API (R5.3).
- [x] 3. `src/lib/domain/statuses.ts` con el mapa de Design y `tests/ux-statuses.test.ts`: exhaustividad por tipo, desconocido, null y severidad por valor (R2.1–R2.4, R2.6, [D2]).
- [x] 4. `src/lib/domain/glossary.ts`: términos, tipos de incidente y de OT y etiquetas de Rekognition. `incidentTypeLabel` de `smartvisionLabels.ts` pasa a delegar en él (R3.1, R3.2).
- [x] 5. `src/lib/format.ts` sobre el parser del fix, con `tests/ux-format.test.ts` lanzado con `TZ=Asia/Tokyo` (R4.1–R4.4, [D3]).
- [x] 6. `scripts/check-copy.mjs` y `tests/ux-copy.test.ts`, con la lista de archivos migrados todavía vacía (R3.5).

## PR 2 — Primitivas de presentación y de estado (`feat(ui)`)
- [x] 7. `src/lib/queryView.ts` (`queryView`, `measuredFrom`) con `tests/ux-query-view.test.ts` como tabla de verdad (R5.1, R5.3).
- [x] 8. `StatusBadge` (R2.5).
- [x] 9. `PageHeader` en `ui`, con `common/PageHeader` reexportando (R6.1).
- [x] 10. `KpiCard` y `KpiGrid` (R6.2).
- [x] 11. `EmptyState` con 4 variantes y acción, en `ui`, con `common/EmptyState` reexportando con la variante `no-data` (R6.3).
- [x] 12. `DataBoundary`, `StaleNotice` y `DegradedNotice`, generalizados desde el dashboard (R5.2, R5.4).
- [x] 13. Toast accesible: dos regiones vivas, Cerrar, duración por longitud y pausa (R9.1). Es un cambio global: afecta a todas las pantallas, con la misma API.
- [x] 14. `src/lib/errors/`: catálogo por servicio, `apiErrorMessage` movido (con reexport en `utils/apiError.ts`), filtro de mensajes en inglés y `toastError`. `ApiErrorState` en `ui`, con textos para el gestor (R9.2–R9.5).
- [x] 15. `tests/ux-primitives-ui.test.mjs`: SSR de todo lo anterior en cada estado (R14.4).

## PR 3 — Diálogos, panel lateral y formularios (`feat(ui)`)
- [x] 16. `ui/dialog.tsx` con la misma API más `size`, `description`, `footer`, `role` y `aria-labelledby`, sobre el hook de foco del fix. Los 23 usos siguen compilando sin cambios (R8.1).
- [x] 17. `ConfirmDialog`, con nota opcional u obligatoria validada en el campo (R8.3).
- [x] 18. `Drawer` (`sm`/`md`/`lg`) en `ui`, con `common/DetailDrawer` reexportando (R8.1, R8.2).
- [x] 19. `FormField`, más `Select` e `Input` con nombre accesible obligatorio por tipo. Los usos actuales sin nombre se corrigen en este mismo commit: hoy no compilarían (R8.4, R8.5).
- [x] 20. `DetailList`, con `DetailField` reexportando un par válido (R8.6).
- [x] 21. Ampliar `tests/ux-primitives-ui.test.mjs` y confirmar que los tests de teclado del fix siguen en verde (R14.5).

## PR 4 — Tabla, URL y primera pantalla: Alertas IA (`feat(smartvision)`)
- [x] 22. `DataTable` sobre `@tanstack/react-table`: orden, prioridad por container query, cabecera fija, fila abrible con el teclado, paginación única y conservación de filas en el refetch, con sus tests SSR (R7.1, R7.2, R7.4).
- [x] 23. `useUrlState`, sus códecs y `useUrlDetail`, con `tests/ux-url-state.test.ts` (R10.1–R10.3).
- [x] 24. Fixture SSR de SmartVision sin red, con 503 y con datos, **antes** de migrar (R5.5).
- [x] 25. Migrar la bandeja:
  - `PageHeader`, `KpiGrid` y `StatusBadge`;
  - `DataTable` con orden por severidad y antigüedad;
  - por defecto, "Abiertas";
  - filtros y `alertId` en la URL;
  - `minmax(0,1fr)`;
  - el detalle en `Drawer` con un título humano.

  Borra `StatsCard`, `AlertSeverityBadge`, `AlertStatusBadge` y el skeleton de refetch (U08, U09, U21, U30; R10.4).
- [x] 26. `AiAnalysisCard` en el contexto de alerta:
  - los "No aplica" repetidos se agrupan;
  - sin "Proveedor (obsoleto)";
  - el UUID solo en "Detalles técnicos";
  - el texto de confirmación de "Crear incidente" (U11, U33; R3.3, R3.6).
- [x] 27. Grep de hex, paleta y copy de la página, axe, y responsive a 1024, 1280 y 1440, anotados en el PR (R13.4).
  - `tests/ux-smartvision-closing.test.mjs`: grep de hex y paleta, copy y ancho de las columnas por prioridad.
  - En Chrome sobre el fixture: sin scroll horizontal a 1024, 1280, 1440 y 1920 px; Lighthouse Accesibilidad 100 (con y sin el panel). axe-core 4.10.2 sobre el preview queda para la descripción del PR.

## PR 5 — Navegación y entidades (`feat(ui)`)
- [x] 28. `navGroups` en `config/navigation.ts`, `Sidebar` con grupos, `aria-current` y marca no cromática, y `DashboardLayout` con `minmax(0,1fr)` y `min-w-0`. Los nombres según [D4] (R12.1–R12.5).
  - `navGroups` y `navFooter` (Soporte, Perfil y Configuración, junto a "Cerrar sesión"); `isNavItemActive` cubre las subrutas y el alias `/alerts`. Se borra `sidebarItems`.
  - El título de la página de Evidencias pasa a "Evidencias", para que coincida con su entrada.
  - `DashboardShell` (rejilla `16rem minmax(0,1fr)`) se puede renderizar sin sesión en los tests. `tests/ux-navigation.test.mjs`.
- [x] 29. `src/lib/domain/entities.ts`:
  - `entityHref`;
  - `useEntityName`, con `buildDriverNameIndex` movido desde `reports/model/driverNames.ts` (que reexporta) y la resolución por `auth0Subject`;
  - `ENTITY_ROUTES_READY`.

  Con `tests/ux-entities.test.ts` (R11.2, R11.5).
  - `entities.ts` solo tiene lógica pura (`resolveEntityName`, `entityLinkHref`, `entityOptions`, `toUserSources`), porque `node:test` lo importa sin Vite. El hook vive en `src/lib/domain/useEntityName.ts`, sobre las claves de caché de las pantallas, y devuelve además `loading`, `title` (nunca se pinta) y `link` (actor `incident:<uuid>`).
  - `ENTITY_ROUTES_READY` = alerta, incidente y evidencia: las únicas pantallas que ya leen su parámetro de detalle.
- [x] 30. `EntityLink` y `EntitySelect` (combobox ARIA 1.2), con sus tests SSR (R11.1, R11.4).
  - Más `EntityName` (R11.3). El teclado del combobox es una función pura (`entity-select-state.ts`). `tests/ux-entities-ui.test.mjs`.
  - Primer consumidor (R13.1): el detalle de la alerta nombra a quien reconoció, resolvió o reabrió, en lugar del subject de Auth0 (U14).
- [x] **Hito:** núcleo listo. Se avisa de que el paso 3 (despacho) puede empezar sobre estas primitivas (R13.3).

**Huecos de datos del backend para los nombres** (BE-p, sin endpoints nuevos en este spec):
- **Conductor:** `DriverResource` de fleet solo trae `email` y `licenceNumber`. El nombre sale de cruzar con `GET /api/v1/users` por correo; si no casa, se pinta "Conductor sin nombre (correo)".
- **Usuario:** solo hay el directorio completo `GET /api/v1/users`. Si un rol no puede leerlo, quien actuó sale como "Usuario sin perfil", nunca con su subject.
- **Vehículo:** `VehicleResource` trae `brand` y `model`, pero el mapper del frontend los descarta. El dato secundario (el modelo) queda para el PR 9.
- **Alerta, incidente, evidencia y OT:** no hay una lista barata con un título humano. Se nombran con un identificador corto ("Alerta 907d425d", "OT 3") hasta que el BFF devuelva los nombres (R11.5).

## PR 6 — Incidentes (`feat(incidents)`)
- [x] 31. Fixture de la página sin red, con 503 y con datos (R5.5).
  - `tests/ux-incidents-states.test.mjs` sobre `tests/fixtures/incidents.json`, con la red simulada (incident-service, el BFF y las listas de fleet e iam). Lo que la página antigua rompía entró como `todo` y la migración lo volvió test normal.
- [x] 32. Migrar:
  - KPI con `Measured`;
  - `DataTable` con fecha, antigüedad, conductor y ruta como `EntityLink`, ordenada por severidad y antigüedad;
  - filtros e `incidentId` en la URL;
  - `Drawer`;
  - glosario ("Incidente", "Crítica/Alta");
  - `StatusBadge`.

  Borra el bloque KPI en línea, `IncidentSeverityBadge` e `IncidentStatusBadge` (U02, U31, U38).
  - KPI: activos y activos por severidad ("Severidad crítica"…), cada uno enlazado a la lista filtrada.
  - Por defecto, los activos (abiertos, escalados y en curso), como "Abiertas" en Alertas IA; "Todos" en el filtro de estado.
  - Columnas: severidad, estado, tipo y antigüedad (prioridad 1); conductor y responsable (`EntityName`, 2); fecha, ruta y origen (3).
  - `?sourceAlertId=` (enlaces anteriores) se reescribe a `?incidentId=`. Se borran también `IncidentDetailPanel` e `incidentToOpen`.
  - `incidentStatusLabels` e `incidentSourceLabel` leen el mapa de estados: "En curso" y "Gestor".
- [x] 33. El detalle muestra la alerta y la evidencia vinculadas como `EntityLink` cuando el BFF las trae (U12). `AssignResponsibleDialog` usa `EntitySelect` de usuarios (U13).
  - El BFF solo trae `sourceAlertId` y `sourceClientEvidenceId` (incidentes de IA). En un reporte del conductor sin ellas, el panel lo dice en lugar de esconder la sección; la alerta vinculada por `DRIVER_REPORT_EXISTS` sigue sin llegar al incidente (BE-p).
  - "Reportar incidente" también elige al responsable con `EntitySelect`. Los diálogos pasan a `FormField` y al glosario.
- [x] 34. Grep, axe y responsive (R13.4).
  - `tests/ux-incidents-closing.test.mjs`: grep de hex y paleta, copy, "Incidencia", lo borrado y el ancho de las columnas por prioridad a 1024, 1280, 1440 y 1920 px.
  - axe-core 4.10.2 y el script de ancho en Chrome sobre el preview quedan para la descripción del PR.

## PR 7 — Evidencias (`feat(evidence-analyses)`)
- [x] 35. Fixture, migración con `DataTable`, URL, `Drawer` y `StatusBadge`. Los filtros "Conductor/Ruta/Orden ID" pasan a `EntitySelect` (U13). Borra `EvidenceAnalysisStatusBadge`.
  - `tests/fixtures/evidence-analyses.json` (forma del BFF, con `alerts[]` y una sección degradada) y `tests/ux-evidence-states.test.mjs`, primero con `todo` y después en verde.
  - Por defecto, todas y la más reciente primero; orden por estado (más grave primero) o fecha. `status`, `driverId`, `routeId`, `orderId`, `sort`, `page`, `size` y `evidenceId` en la URL. Reglas puras en `model/history.ts` (`tests/ux-evidence-history.test.ts`).
  - El panel se titula "Foto de entrega · 29 nov 2026, 09:55". El conductor se nombra con `EntityName` (el `displayName` del BFF es el correo). El detalle sigue leyendo de ai-validation y fusionándose con la fila (`mergeEvidenceDetail`).
  - "Conclusiones con IA" pasa a tokens y a `formatDateTime`, sin cambiar la petición (`fraudRisk`); su resultado (`InsightsResult`) se prueba en SSR.
- [x] 36. La evidencia enlaza a sus alertas y a su incidente con `EntityLink` (U12). `acknowledgedBy`, `resolvedBy` y `reopenedBy` con `EntityName` (U14).
  - Las alertas salen del `alerts[]` que el BFF ya mandaba en cada fila: sin peticiones nuevas. Columna "Alertas" en la lista y "Alertas: 1 resuelta · Incidente 9a4e1f72" bajo el título del panel.
  - `ActedBy` sale del panel de la alerta para compartirse. Si la lista no trae la evidencia o el BFF no pudo leer sus alertas, "No disponible", nunca "Sin alertas".
  - "Contexto operativo" pasa de `AiAnalysisCard` (con "Conductor #n") al panel, con `EntityName`/`EntityLink`.
- [x] 37. Grep, axe y responsive.
  - `tests/ux-evidence-closing.test.mjs`: grep de hex y paleta, copy, lo borrado no vuelve y ancho de columnas por prioridad.
  - En Chrome sobre el fixture: sin scroll horizontal a 1024, 1280, 1440 y 1920 px; Lighthouse Accesibilidad 100 con y sin el panel; Enter abre y Escape vuelve a la lista. axe-core 4.10.2 sobre el preview queda para la descripción del PR.

## PR 8 — Mantenimiento, solo primitivas (`feat(maintenance)`)
- [x] 38. Fixture. KPI con `Measured`, porque hoy pinta 0 mientras carga (U02). `StatusBadge` para el estado, la prioridad y el tipo traducidos (U16).
- [x] 39. "Vehículo ID" y "Técnico ID" pasan a `EntitySelect` (U13). `formatMoney` de `lib/format` (U17). El panel de OT pasa a `Drawer`, con `maintenanceOrderId` en la URL. `FormField` en los formularios.
- [x] 40. Borra los 3 `MetricCard`, las clases de badge en línea, el `formatMoney` local y `ChangeStatusDialog`, que no se usaba (R13.5).
- [x] 41. Grep, axe (`select-name` × 3 a 0) y responsive.
  - `tests/ux-maintenance-closing.test.mjs` verifica tokens, copy, código retirado, etiquetas y anchos de columna.
  - Chromium con el fixture local y axe-core 4.10.2 dio 0 infracciones en la lista, el detalle de OT, la consulta de plan y ambos formularios de creación. La lista cabe sin desborde a 1024, 1280, 1440 y 1920 px. Enter abre la OT y Escape devuelve el foco a la fila.

## PR 9 — Vehículos y Conductores (`feat(vehicles)` + `feat(drivers)`, dos commits de pantalla)
- [x] 42. Vehículos: fixture, `KpiCard` sin `truncate`, `DataTable`, `vehicleId` en la URL, `Drawer` y `StatusBadge`. Borra `MetricCard`, `VehicleStatusBadge`, `VehicleDetailsPanel` y `src/modules/vehicles`.
- [x] 43. Conductores: fixture, nombre humano (U14), `driverId` en la URL y `Drawer`. "Rutas asignadas" muestra "—" con el motivo en lugar de "-" (la lista real es del despacho). Borra `DriverDetailsPanel` y `src/modules/drivers`.
- [x] 44. Grep, axe y responsive.
  - Los fixtures SSR cubren carga, falta de conexión, 503, vacío y datos. `tests/ux-vehicles-drivers-closing.test.mjs` comprueba paleta, copy y retiro del código anterior.
  - Chromium con axe-core 4.10.2 reportó cero infracciones críticas o graves en los listados, los paneles y los formularios. Quedó un aviso menor por el encabezado «Acciones», oculto visualmente en Vehículos.
  - Los listados y paneles caben a 1024, 1280, 1440 y 1920 px. Enter abre el detalle, Escape restaura el foco al volver a la lista y la recarga conserva el filtro. El alta de vehículo, el cambio de estado y la asignación de ruta se verificaron con respuestas simuladas.

## PR 10 — Órdenes y Rutas como listas de consulta (`feat(orders)` + `feat(routes)`)
- [x] 45. Órdenes: fixture, `DataTable` ordenable, con la fecha y la ruta cuando el dato existe, detalle en `Drawer` en lugar del panel en línea, y `orderId` en la URL (U26). Borra `MetricCard` y el panel en línea.
  - `tests/fixtures/orders.json` y `tests/ux-orders-states.test.mjs`. Por defecto, la más reciente primero (`createdAt` de delivery; sin él, "—" y al final). `q`, `status`, `sort`, `page`, `size` y `orderId` en la URL.
  - Columnas: orden (dirección y "Orden 61"), ruta y estado (prioridad 1); conductor y fecha (2); vehículo y peso (3). Si las rutas no cargan, la ruta dice "No disponible", nunca "Sin ruta". Los KPI enlazan a la lista filtrada.
  - El panel mantiene las acciones: asignar o cambiar ruta, marcar como lista y, solo para el conductor, tránsito y entrega. `EntityLink` ya enlaza a las órdenes.
- [x] 46. Rutas: fixture, `StatusBadge` (sin "CANCELLED" crudo), `routeId` en la URL y `Drawer`. **No** se rediseñan la tarjeta ni el diálogo de asignación: eso es del paso 3. Borra `RouteStatusBadge`, `RouteDetailsPanel` y `src/modules/routes`; `fleet.types.ts` se mueve a su feature.
  - `tests/fixtures/routes.json` y `tests/ux-routes-states.test.mjs`. `q`, `status`, `driver`, `vehicle` y `routeId` en la URL; conductores por nombre y no por correo.
  - El panel enlaza conductor, vehículo y órdenes, y muestra las horas de fleet y, si llega, la cancelación (`cancelledAt`, `cancelReason`), sin acciones nuevas. "Marcar entregada" ya no se ofrece en rutas completadas o canceladas. `EntityLink` ya enlaza a las rutas.
  - `fleet.types.ts` no se movió: sin `src/modules/routes` solo lo usaba `services/fleet.service.ts`, que nadie importaba. Se borraron los dos (R13.5).
- [x] 47. Grep, axe y responsive. Si el paso 3 ya tocó estas pantallas, este PR se rebasa sobre él.
  - `tests/ux-orders-routes-closing.test.mjs`: paleta, copy, código retirado y ancho de columnas por prioridad.
  - Chromium headless con axe-core 4.10.2 sobre los fixtures: 0 infracciones en la lista y el panel de Órdenes (con y sin ruta, y con las rutas caídas), y en la lista y los paneles de Rutas (planificada, en curso y cancelada). Lo único que salió, el cuerpo del `Drawer` desplazable sin nada enfocable, se corrigió en el `Drawer`. Sin desborde horizontal a 1024, 1280, 1440 y 1920 px. Enter abre el detalle y Escape devuelve el foco a la fila o a la tarjeta.

## PR 11 — Dashboard, solo primitivas (`feat(dashboard)`)
- [x] 48. Sustituir `DashboardKpiCard`, `DashboardStatusBadge`, `DashboardWidgetState`, `DashboardDegradedNotice` y `DashboardDetailsPanel` por las primitivas. Los KPI enlazan a la lista filtrada por URL. Sin títulos recortados a 1280 ni a 1440 (U19).
  - `KpiGrid` con mínimo de 13,25 rem: 4 + 3 a 1280 y 1440 px, una fila a 1920. Enlaces: Vehículos, Conductores, Órdenes y Mantenimiento a su lista; "Rutas activas" a `/routes?status=IN_PROGRESS`; "Incidentes abiertos" a `/incidents` (por defecto, los activos). "Rutas sin asignar" va a `/routes` sin filtro, porque Rutas no tiene uno equivalente (paso 3).
  - `queryView` + `DataBoundary`: sin red o con 503, "No disponible" con Reintentar; si "Refrescar" falla, los datos se quedan con "No se pudo actualizar" (U02). `DegradedNotice` junta los motivos de cada sección.
  - `StatusBadge` por dominio en filas, paneles y ejes de las gráficas; las barras de severidad toman el relleno de su tono. Tipos de incidente y de OT del glosario, `lib/format` y "Sin vehículo/conductor/responsable" en lugar de "#-". Los nombres siguen como id corto ("Vehículo 10"): resolverlos pediría listas que el dashboard no pide hoy.
  - El detalle de ruta y la salud del vehículo pasan a `Drawer`, con `?routeId=` y `?vehicleId=` en la URL. Incidentes y OT abiertos enlazan a su detalle con `EntityLink` (con la etiqueta del BFF, sin peticiones nuevas).
- [x] 49. Mantener en verde `tests/ola0-dashboard-*.test.*` y `dashboard-kpis.test.ts`, adaptando solo los selectores. Borra `common/SeverityBadge`.
  - Cambian solo los selectores: `KpiCard`/`StatusBadge` en lugar de los componentes borrados, `MemoryRouter`, la rejilla `auto-fit` y las clases de tono. `modal-layers.test.mjs` prueba el `Drawer`. Nuevos: `tests/fixtures/dashboard.json`, `ux-dashboard-states.test.mjs`, `ux-dashboard-labels.test.ts` y `ux-dashboard-closing.test.mjs`.
- [x] 50. Grep, axe y responsive. El layout de atención no se toca (paso 4).
  - Chromium headless con el fixture y axe-core 4.10.2: 0 infracciones en el dashboard, con el detalle de ruta, con la salud del vehículo, con 503 y con una sección degradada. Sin desborde a 1024, 1280, 1440 y 1920 px; ningún título de KPI recortado.
  - Enter en una ruta abre el `Drawer`; "Ver salud del vehículo" añade `vehicleId`; Escape vuelve a la ruta y otro Escape a la lista, con el foco en la fila. Solo se piden `dashboard/operations`, `routes/{id}/overview` y `vehicles/{id}/health`.

## PR 12 — Reportes, Soporte, Perfil y Configuración (`feat(reports)`, `feat(support)`, `feat(settings)`)
- [x] 51. Reportes:
  - `RunStatusBadge` pasa a `StatusBadge`, porque hoy revienta con un estado desconocido;
  - `KpiGrid` se reescribe sobre `KpiCard`;
  - los errores sin "gold" (U24, copy).
  - El estado sale de `report.run` ("En preparación", "Listo", "Fallido"); un valor nuevo es "Desconocido (X)".
  - `KpiGrid` (rejilla `auto-fit` de 12 rem): un valor nulo es "No disponible" con motivo, la variación conserva su formato ("+3 (+25.00 %) vs semana anterior") y la ayuda es texto visible, también en el PDF.
  - `model/failure.ts` traduce cada `failureReason` de `ReportGenerator` a qué pasó y qué hacer (esperar a mañana, elegir otro periodo, crear un ticket en Soporte); un motivo nuevo con jerga sale genérico. `tests/ux-reports-failure.test.ts`.
  - Lista y run con `queryView` + `DataBoundary`: sin red o con 503, "No pudimos cargar los reportes" con Reintentar, nunca "Todavía no hay reportes". El sondeo del run no pinta la barra de refresco. `lib/format`, tokens y tildes; sin "Datos al —". Generar, ver el PDF y el resumen con IA no cambian. `tests/ux-reports-ui.test.mjs`.
- [x] 52. Soporte: `StatisticCard` y sus 3 badges pasan a las primitivas, el verde propio pasa al primario de marca y las fechas a `lib/format`.
  - Estado, prioridad y categoría con `StatusBadge` ("En curso", "Crítica"); la categoría entra al mapa como dominio neutral `ticket.category` (como el tipo de OT). El avance del ticket ya no imprime el código crudo.
  - Cuatro `KpiCard` con `measuredFrom`: sin red o con 503, "No disponible", nunca 0. Lista y detalle con `DataBoundary`, sin `VITE_SUPPORT_API_URL` ni "microservicio". `PageHeader`, `DetailList`, sentence case. `tests/ux-support-ui.test.mjs`.
  - La tabla se muestra desde 1280 px; por debajo, las tarjetas (a 1024 px la tabla no cabía junto al menú).
- [x] 53. Perfil y Configuración: `PageHeader`, `FormField` y `DataBoundary`, conservando la lógica de perfil que deje el fix.
  - La identidad de Auth0 sigue visible; el perfil de iam pasa por `DataBoundary`: 404 invita a crearlo, error sin datos con Reintentar, sin red "Sin conexión" y una relectura fallida deja el formulario a la vista pero bloqueado. Configuración sigue guardando solo Nombres y Apellidos.
  - Sin el `px-4 md:px-8` propio que desalineaba la cabecera. Los tests de perfil y del alta de cliente buscan los campos por su etiqueta.
- [x] 54. Grep, axe y responsive.
  - `tests/ux-reports-support-profile-closing.test.mjs`: paleta, copy, lo retirado no vuelve, "gold" solo en el traductor y las primitivas de Perfil y Configuración.
  - Chromium headless sobre fixtures SSR con axe-core 4.10.2 (lista de reportes con datos, vacía y 503; run listo y fallido; Soporte con datos y 503; detalle de ticket; Perfil con y sin perfil; Configuración con y sin perfil): 0 infracciones. Lo único que salió, "Eliminar" en rojo #EF4444 (3,8:1), se corrigió en la variante `danger` de `Button`.
  - Sin desborde horizontal a 1024, 1280, 1440 y 1920 px. Para eso la tabla de reportes baja a 40 rem y la de tickets espera a 1280 px.

## PR 13 — Cierre (`refactor(ui)` + `docs`)
- [x] 55. Activar `check-copy` sobre todo `src/`, más los greps globales: hex y paleta cruda fuera de `styles/` y `lib/tokens.ts`; `toLocaleString(` fuera de `lib/format.ts`; un solo badge de estado y un solo KPI (R1.5, R2.5, R3.5, R4.5, R6.4).
  - Paleta cruda sustituida por tokens en 32 archivos: las primitivas y el layout, Reportes (paneles, PDF, gráficas, que leen `lib/tokens`), la tarjeta y los diálogos de Rutas, los diálogos de Órdenes, los modales de tickets y las pantallas de acceso y registro.
  - Cambian a la vista: el chip "IA" del resumen (violeta → `brand`), el logo "CB" del acceso (azul → `brand`), el texto del aviso de perfil incompleto (`amber-900` → `warning`), los bordes de checkbox y el hover de la tarjeta de ruta (`slate-300` → `border-control`) y el foco del select de "Completar orden" (azul → `brand`). El resto conserva el color o pasa al token que Design ya definía (`#64748B` → `text-muted`, rojos → `critical`).
  - El PDF fallido ya no muestra `lastError` (la excepción del renderer o de S3): dice qué hacer. `toLocaleString` pasa a `formatNumber` con las mismas opciones. 24 palabras sin tilde corregidas en el diálogo de asignación, sus validaciones y el dashboard.
  - `MIGRATED_FILES` de `check-copy` es todo `src/`. `tests/ux-foundations-closing.test.mjs`: copy, paleta, `toLocale*String`, `StatusBadge` como único badge (se borra el `Badge` genérico), `KpiCard` como único KPI y que lo borrado no vuelve.
- [x] 56. Borrar `components/common`, `components/shared` y los reexports temporales (R13.5).
  - `ErrorBoundary` pasa sin cambios a `ui/error-boundary`; `TablePagination` no tenía usos. Se borran también `DetailField`, `utils/apiError`, el reexport de `buildDriverNameIndex` en `reports/model/driverNames` y el de `Measured` en `aiAnalysis`, con sus importadores apuntando a `lib`.
- [ ] 57. *(Prioridad baja)* Menú plegable por debajo de 1024 px (R12.6, U29). Si no cabe, se anota como descartado.
  - **Descartada (2026-11-30).** El PR de cierre no cambia el comportamiento antes de la demo del 2026-12-02, y el gestor trabaja con portátil (U29). Queda para después del paso 4, si la prueba con un gestor lo pide.
- [x] 58. *(Si se aprueba [D1])* `axe-core` y `jsdom` como `devDependencies`, y `tests/ux-axe.test.mjs` sobre todos los fixtures (R14.1).
  - `axe-core` 4.10.2 y `jsdom` 30.1.3, con versión exacta. Los arneses de los `ux-*-states` pasan sin cambios a `tests/helpers/pages/` para compartirlos.
  - `tests/ux-axe.test.mjs`: las nueve pantallas con fixture, con datos, con el detalle abierto, sin red y con 503 (más los planes de Mantenimiento), con las reglas WCAG 2.2 AA y best-practice salvo `color-contrast`. Falla con `critical` o `serious`; un último test comprueba que el arnés detecta `select-name` y una `dl` inválida.
- [x] 59. Verificación final en el preview (abajo). Actualizar `spec.json` y `CLAUDE.md`.
  - `npm test` (754), `npm run build` y `npm run lint` en verde; `npm run lint` sin avisos.
  - Arnés local, no el preview: Chromium headless con el CSS del build, el layout real (menú y `DashboardShell`) y los fixtures SSR de Dashboard, Alertas IA, Evidencias, Incidentes, Rutas, Órdenes, Vehículos, Conductores, Mantenimiento y Reportes, en 29 estados (lista, detalle, sin red o 503). axe-core 4.10.2 con `color-contrast` a 1024 y 1440 px: 0 `critical` y 0 `serious`; solo el aviso menor conocido de Vehículos (`empty-table-header`). Script de ancho: `[]` y sin scroll de página a 1024, 1280, 1440 y 1920 px en los 116 casos. Sin hidratar: las gráficas de Recharts no se pintan.
  - Sin red y con 503 lo cubren los `ux-*-states`; Escape, foco y Enter, `dismissable-layer`, `modal-layers` y los tests de `DataTable`; la URL, `ux-url-state` y los states. Soporte, Perfil, Configuración y el detalle de un reporte no se volvieron a medir en Chromium (el PR 12 los midió; aquí solo cambian clases de color).
  - Quedan para el ensayo sobre el preview recién sembrado: axe y ancho en las 13 páginas, teclado y "Atrás" con el filtro (T10), y la prueba con un gestor.

## Verificación de cierre del paso 2
- Todas las tareas marcadas, salvo la 57 o la 58 si se descartan de forma explícita.
- `npm test`, `npm run build` y `npm run lint` en verde, sin errores de lint nuevos respecto a la línea base del PR 1.
- En el preview de Vercel contra dev, recién sembrado:
  - **axe**: 0 `critical` y 0 `serious` en las 13 páginas del gestor. Hoy hay 8 `critical` (`select-name`) y 5 `serious` (`05` §4.3);
  - **responsive**: el script de Design devuelve `[]` a 1024, 1280, 1440 y 1920 en las 13 páginas;
  - **sin red** (DevTools Offline): ninguna página muestra "0" ni "No hay…". Todas muestran "No disponible" o "No se pudo actualizar" con Reintentar;
  - **teclado**: Tab, Escape y Enter en un diálogo, en un drawer y en una fila de cada lista;
  - **URL**: abrir una alerta, un incidente y una evidencia, recargar y pulsar "Atrás" vuelve a la lista con el mismo filtro (T10).
- **Prueba con un gestor real**, guion de `05` §9:
  - T4 en ≤ 3 clics;
  - T10 sin perder el filtro;
  - ningún "¿cero o no sé?";
  - la línea base del SUS y de la prueba de 5 s registrada para comparar tras los pasos 3 y 4.
