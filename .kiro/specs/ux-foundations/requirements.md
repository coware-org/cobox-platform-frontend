# Requirements — ux-foundations

> **Aprobado (2026-11-30)** por el usuario, con las recomendaciones de **[D1]–[D4]**. El conflicto **C5** (alta de conductor) se resuelve con un spec propio de backend, `driver-onboarding`, antes del paso 3.

## Contexto

Paso 2 de la secuencia aprobada (`diagnostico-ui-2026-11-29/00-resumen-y-plan.md` §5b): la "Ola U". Es la base transversal sobre la que se construirán la vista de despacho (paso 3, frontend de la Ola 2), el dashboard de atención (paso 4) y las órdenes de taller (paso 5). La auditoría de UX con datos del 2026-11-30 (`05-auditoria-ux.md`, U01–U38) mostró que la deuda es de base, no de pantalla. Construir el despacho y el dashboard encima de lo que hay obligaría a rehacerlos (§5b).

Las citas `archivo:línea` son de `origin/main@9ea1d42` (PR #21, Ola 1), el mismo commit que auditó `05-auditoria-ux.md` y el que está desplegado en Vercel.

Hechos verificados:

- **No hay tokens de diseño.**
  - `src/styles/index.css:1` solo importa Tailwind. No hay ningún `@theme`.
  - Los colores van en hex dentro de cada componente: `ui/button.tsx:11-14`, `ui/card.tsx:5`, `layouts/Sidebar.tsx:18,37`, `src/index.css:6-7`.
  - El botón `danger` usa `#EF4444` como texto sobre blanco (`ui/button.tsx:14`), que da 3,76:1 y no pasa AA.
  - axe marca dos contrastes graves fuera del dashboard: azul `#3B82F6`/`#EFF6FF` a 3,38:1 ("En Progreso" de incidentes) y ámbar `#D97706`/`#FFFBEB` a 3,07:1 ("Planificada" de rutas) (U28, `05` §4.3).
- **Hay un estado con varios colores y una sola forma de pintarlo por pantalla.**
  - 14 archivos `*Badge*.tsx` (por ejemplo `common/SeverityBadge.tsx`, `features/dashboard/components/DashboardStatusBadge.tsx`, `features/incidents/components/IncidentStatusBadge.tsx`, `features/reports/components/RunStatusBadge.tsx`), más las clases en línea de Mantenimiento y Órdenes. La auditoría cuenta 16 variantes (U35).
  - El mismo valor sale con colores distintos. HIGH es rojo en `SeverityBadge.tsx:15`, y CRITICAL, morado en `:16`. El mapa de `DashboardStatusBadge.tsx:25-55` va solo por valor, sin dominio: `OPEN` es ámbar para cualquier objeto, y `PLANNED` es neutro.
  - Un valor desconocido sale vacío o crudo, y `RunStatusBadge` revienta (`05` §4.1).
- **El vacío y el "no disponible" se confunden fuera del dashboard (U02).**
  - Con react-query 5, una consulta en pausa por falta de red no es `isLoading` ni `isError`. `AppProviders.tsx:5-12` no fija `networkMode`, así que cae en la rama vacía: `IncidentsPage.tsx:402-412` pinta "No hay incidencias para mostrar".
  - Mantenimiento pinta los 5 KPI en 0 mientras carga (`J6-mantenimiento-cargando-ceros.jpeg`).
  - "Refrescar" sin red conserva "Generado 5:04" sin avisar.
  - El dashboard ya lo resuelve con sus propios componentes: `DashboardKpiCard.tsx:8` (`value: number | null`), `DashboardWidgetState.tsx:4-19` y `DashboardDegradedNotice.tsx:19-22`. Ninguna otra pantalla los usa.
  - La Ola 1 dejó `Measured<T>` en `features/evidence-analyses/services/aiAnalysis.ts:22-29`, pero solo dentro de `AiAnalysisCard`.
- **Las primitivas compartidas no sirven para lo que se pide.**
  - `common/PageHeader.tsx:6-13` solo admite título y descripción, y lo usan 5 páginas. Las otras 10 escriben su h1 a mano, en dos tamaños (U35).
  - `common/EmptyState.tsx:1-13` no admite ninguna acción.
  - `shared/ApiErrorState.tsx:11-12` le dice al gestor "Verifica que el backend este disponible y que VITE_API_URL…".
  - Hay 8 variantes de tarjeta KPI (`05` §4.1), y algunas recortan el título con `truncate` (`features/vehicles/pages/VehiclesPage.tsx:256`).
  - `@tanstack/react-table` 8.21 está instalado, pero lo usan 4 páginas sin ordenación (`IncidentsPage`, `OrdersPage`, `SmartVisionPage`, `EvidenceAnalysesPage`). Las otras listas son `<table>` a mano o rejillas de tarjetas.
  - `SmartVisionPage.tsx:294` usa `lg:grid-cols-[1fr_380px]`, y a 1280 desborda 566 px en horizontal (U08). Cada refetch sustituye el `tbody` por un skeleton (`SmartVisionPage.tsx:344-349`, U30).
- **Los diálogos y los paneles laterales tienen 7 implementaciones distintas** (U07, `05` §4.1):
  - `ui/dialog.tsx:18-28`, sin `role`, con 23 usos;
  - `common/DetailDrawer.tsx:22-28`, el único con `role="dialog"`;
  - `DashboardDetailsPanel`, `VehicleDetailsPanel`, `RouteDetailsPanel`, `DriverDetailsPanel` y el panel de la OT dentro de `MaintenancePage`;
  - además, el detalle en línea de Órdenes.

  La gestión de Escape y del foco se está corrigiendo en `fix/utc-dates-profile-topbar` (ver "Trabajo en curso").
- **Toasts y errores.**
  - `ui/toast.tsx:41-49` no tiene `role` ni `aria-live`, no se puede cerrar y desaparece a los 3,2 s (`:31-33`) (U36).
  - `utils/apiError.ts:114-134` (`apiErrorMessage`) traduce por código estable (`:96-105`), pero solo lo usan 4 pantallas.
  - Hay mensajes del backend crudos en inglés ("Cannot transition maintenance order status…", U16).
- **No hay un diccionario único.**
  - Hay etiquetas en `utils/smartvisionLabels.ts`, `features/incidents/labels.ts`, `features/dashboard/utils/formatters.ts:1`, `OrdersPage.tsx:49` y `MaintenancePage.tsx:93`.
  - `incidentTypeLabel` devuelve el código crudo de todo lo que no es SmartVision (`smartvisionLabels.ts:240-246`). Los tipos los fija la app (`ACCIDENT`, `DELAY`, `DAMAGE`, `LOSS`, `THEFT`, `TRAFFIC`, `WEATHER`, `MECHANICAL`, `OTHER`; `cobox-platform-mobile/lib/app/constants.dart:108-127`).
  - Hay unas 75 líneas de texto sin tilde y tres nombres para el incidente (U37, U38, `05` §5).
- **Hay unos 10 formateadores y cuatro formatos de fecha.** Algunos ejemplos: `dashboard/utils/formatters.ts:38-58`, `reports/model/format.ts:39`, `modules/support/utils.ts:13` y `MaintenancePage.tsx:122-125`, que pinta "1450 PEN" (U17).
- **Filtros, enlaces y nombres.**
  - Los filtros usan `useState`, como `RoutesPage.tsx:26-27`. Solo 3 páginas leen la URL, y solo `EvidenceAnalysesPage.tsx:65-73` la escribe (U21, T5).
  - Ninguna mención a un objeto es un enlace (U12).
  - Las personas salen como correo, como "Conductor #n" o como subject de Auth0 (U14).
  - Los datos para nombrarlas ya existen:
    - `GET /api/v1/users` devuelve `auth0Subject`, `email`, `firstName` y `lastName` (`iam-service/.../UserResource.java:15-21`);
    - `features/reports/model/driverNames.ts:6-24` ya cruza conductores con usuarios por correo.
- **Navegación.** `config/navigation.ts:15-27` es una lista plana de 11 entradas, sin grupos. El menú lateral mide 256 px fijos (`Sidebar.tsx:15`).
- **Tests.** No hay Storybook, axe, jsdom ni testing-library. Los tests de interfaz renderizan con SSR mediante `vite.ssrLoadModule` y `renderToStaticMarkup` (`tests/helpers/vite.mjs`, `tests/ola0-dashboard-ui.test.mjs:9-31`).

**Trabajo en curso que este spec NO incluye.** Lo corrige otro agente en `fix/utc-dates-profile-topbar` (frontend) y `fix/utc-timestamps-and-vehicle-check` (backend):
- U01, fechas sin zona: `Instant` en incident-service y un parser del frontend que exige zona;
- U15, el 404 de `/users/me`: el skeleton eterno de Configuración y la invitación a completar el perfil;
- U20, la topbar falsa: búsqueda, campana y engranaje;
- U07, en su parte de teclado: Escape, foco inicial, trampa de foco y devolución del foco en los diálogos.

Este spec **parte de esos arreglos ya fusionados** y no los reabre. En lo que sigue se citan como "resuelto en fix/utc-dates-profile-topbar".

**Decisiones ya tomadas por el usuario:**
- No usar shadcn/ui.
- Las primitivas son propias, en `src/components/ui`, sobre `@tanstack/react-table`, `lucide-react` y Tailwind 4, que ya están instalados.
- No se añade ninguna dependencia de runtime.
- Proceso de spec ligero, como en la Ola 1 y la Ola 2.
- La secuencia de §5b: hitos de prueba con un gestor real tras los pasos 2, 3 y 4.

## Requirements

### R1. Tokens semánticos
1. DEBEN existir tokens en el `@theme` de Tailwind 4 (`src/styles/index.css`) para:
   - superficies: página, tarjeta y apagada;
   - texto: principal, secundario y tenue;
   - bordes: decorativo y de control;
   - marca y foco;
   - los seis tonos de estado (`critical`, `warning`, `info`, `ok`, `neutral`, `unavailable`), cada uno con `fg`, `fill`, `bg` y `border`.

   Los valores y sus contrastes están en Design.
2. Los contrastes DEBEN cumplir, contra la tarjeta `#FFFFFF`, la página `#F8FAFC` y el `bg` propio del tono:
   - texto (`fg`, texto principal y secundario): ≥ 4,5:1;
   - marcas no textuales (`fill`, borde de control, anillo de foco): ≥ 3:1 (WCAG 1.4.11 y 2.4.11).

   Un test puro sobre el mapa de tokens DEBE calcular cada ratio y fallar si alguno no llega.
3. El color NUNCA DEBE ser el único canal: cada tono lleva una forma propia (icono de lucide) y el texto del estado (WCAG 1.4.1, daltonismo; 01 §6).
4. La tipografía DEBE seguir una escala única:
   - título de página;
   - título de sección;
   - cuerpo;
   - leyenda, con 12 px como mínimo;
   - cifra de KPI, con `tabular-nums`.

   El espaciado sigue la base de 4 px de Tailwind con los usos fijos de Design. Hay un solo radio para tarjetas y controles.
5. Un componente migrado NO DEBE contener colores en hex ni clases de paleta cruda (`red-50`, `amber-700`, `#0F766E`…). Solo usa tokens. Lo comprueba un grep en el test de cierre de cada pantalla migrada (R13.4).
6. El tema oscuro queda fuera. Los valores oscuros de 01 §6 se anotan en Design para no tener que recalcularlos.

### R2. Un único mapa de estados y `StatusBadge`
1. DEBE existir un único mapa `dominio → valor → { etiqueta, tono, orden }` (`src/lib/domain/statuses.ts`) para todos los enums que ve el gestor:
   - incidente: estado, severidad y origen;
   - alerta: estado y severidad;
   - análisis: estado;
   - ruta, orden, vehículo y conductor: estado;
   - OT: estado, prioridad y tipo;
   - run de reporte: estado;
   - ticket: estado y prioridad.
2. La severidad DEBE mapearse **por valor, igual en todos los dominios**: `CRITICAL → critical`, `HIGH → warning`, `MEDIUM → info`, `LOW → neutral`. Ver **[D2]**.
3. Los estados terminales `CANCELLED` y `CLOSED` DEBEN ser `neutral`, nunca alarma. `COMPLETED`, `DELIVERED` y `RESOLVED` son `ok`.
4. Ante un valor desconocido, el mapa DEBE devolver "Desconocido (CÓDIGO)" en `neutral`, y ante un null o un vacío, "Sin dato" en `unavailable`. Nunca revienta ni pinta vacío.
5. DEBE existir un único componente `<StatusBadge domain value />` con icono y texto. Sustituye a todos los `*Badge*.tsx` de estado y a las clases en línea. Al cerrar el spec, un grep DEBE encontrar un solo componente de badge de estado.
6. El orden semántico de cada dominio (por ejemplo `CRITICAL, HIGH, MEDIUM, LOW`) DEBE salir del mapa. Lo usan las ordenaciones de R7 y, más adelante, la barra segmentada del dashboard (paso 4).

### R3. Glosario, diccionario de textos y repaso de copy
1. El glosario de `05` §5.1 DEBE ser la referencia: un término por concepto ("Incidente", "Orden", "Orden de trabajo (OT)", "Plan de mantenimiento", "En curso", "Cancelada"…), con concordancia de género con el objeto. Se guarda en `src/lib/domain/glossary.ts`, y los textos de estados salen de R2.
2. DEBEN traducirse los códigos que hoy salen crudos:
   - tipos de incidente (lista de la app, más `SMARTVISION_*`) y tipos de OT;
   - `CANCELLED` en la tarjeta de ruta;
   - "HIGH + CRITICAL" en SmartVision;
   - las etiquetas de Rekognition, con una lista cerrada de las más frecuentes. Una que no esté sale como "Etiqueta: X", nunca sin marcar.
3. La interfaz NO DEBE mostrar texto pensado para desarrolladores: `VITE_API_URL`, "backend", "gold", "ai-validation", "Proveedor (obsoleto)", ni UUIDs en las cabeceras. El UUID sigue disponible en "Detalles técnicos".
4. Botones y títulos DEBEN ir en sentence case. El tono es el tuteo neutro (`05` §5.2).
5. Un script `scripts/check-copy.mjs` DEBE buscar en los literales de texto de `src/` (no en los identificadores) las palabras sin tilde de `05` §5.3, y fallar si encuentra alguna. Se ejecuta con `npm test`.
6. La confirmación de "Crear incidente" DEBE anunciar los dos resultados posibles: crear el incidente o vincular la alerta al reporte del conductor (U33).
7. Los KPI y los badges de severidad DEBEN usar el mismo género ("Crítica · Alta · Media · Baja"), sin "Crítico/Alto" en los KPI (U31).
8. "En ruta" (`ON_ROUTE`) se mantiene como etiqueta. NO DEBE introducirse una etiqueta derivada "Asignado": con `dispatch-assignment` R5.2, `ON_ROUTE` pasa a significar "ejecutando una ruta ahora", y la etiqueta actual se vuelve correcta (ver Reconciliación, conflicto C4).

### R4. Formato único de fechas, números y unidades
1. DEBE existir un único módulo `src/lib/format.ts`:
   - `formatDateTime` y `formatDate`: "30 nov 2026, 15:12", formato de 24 h, sin segundos;
   - `formatRelative`: "hace 2 h", con la fecha absoluta en `title`;
   - `formatNumber`, `formatMoney`, `formatWeight`, `formatDistance` y `formatPercent`.

   Todos usan `Intl` con `es-PE` y `America/Lima` fijos, no el huso del navegador.
2. Toda fecha DEBE entrar por el parser que exige zona, resuelto en fix/utc-dates-profile-topbar. Este spec no lo reimplementa: lo consume.
3. Un null o undefined DEBE salir "—" con su motivo cuando se conoce (R5). Nunca "0", "-" ni "Datos al -".
4. La moneda DEBE salir con su símbolo ("S/ 1,450.00", según **[D3]**), nunca "1450 PEN".
5. DEBEN desaparecer los formateadores locales que sustituye (unos 10, `05` §4 y U17). Al cerrar, un grep de `toLocaleString(`/`toLocaleDateString(` fuera de `src/lib/format.ts` DEBE dar 0.

### R5. Estados de datos estándar: cargando, sin red, error, vacío, degradado, con datos y datos viejos
1. DEBE existir una función pura `queryView(query, { isEmpty, degraded })` que convierta un resultado de react-query 5 en uno de estos estados:
   - `loading`;
   - `offline`: la consulta está en pausa porque no hay red, con o sin datos previos;
   - `error`: con o sin datos previos;
   - `empty`;
   - `ok`.

   Los estados con datos llevan `stale: boolean` y `degraded: DegradedSection[]`.
2. DEBE existir `<DataBoundary view>`, que pinta cada estado de forma estándar:
   - `loading`: skeleton con la geometría final;
   - `offline` y `error` sin datos: `EmptyState` en su variante `unavailable`, con el motivo y el botón Reintentar;
   - `error` u `offline` con datos: los datos y un aviso "No se pudo actualizar · datos de hace X · Reintentar";
   - `empty`: el `EmptyState` que pase la pantalla;
   - degradado: el aviso de secciones, generalizado a partir de `DashboardDegradedNotice`.
3. **Regla null ≠ 0.** Un KPI, un conteo o una lista NO DEBEN mostrar "0" ni "No hay…" si su consulta no terminó con éxito, o si su sección está degradada. Los valores se modelan como `Measured<T>`; el de `aiAnalysis.ts:22-29` se mueve a `src/lib/measured.ts`, con un reexport desde su ubicación anterior.
4. Un refetch NO DEBE vaciar una tabla ni una tarjeta que ya tenga datos. Se indica con un aviso discreto (`aria-busy` y una barra fina), sin sustituir filas (U30).
5. Los fixtures SSR de cada estado (R14.4) DEBEN demostrar que, sin red y con un 503, ninguna pantalla migrada pinta "0" ni "No hay…".

### R6. `PageHeader`, `KpiCard` y `EmptyState`
1. `PageHeader` DEBE tener un único tamaño de `h1`. Admite:
   - descripción;
   - acciones, a la derecha;
   - `meta`, por ejemplo "Datos de hace 12 s".

   Todas las páginas del gestor lo usan.
2. `KpiCard` DEBE:
   - aceptar un `Measured<number>` o "cargando";
   - pintar "—", "No disponible" y el motivo cuando no hay valor;
   - fijar el tono por umbral (función del valor → tono);
   - admitir un delta y un detalle;
   - ser un enlace a la lista filtrada cuando recibe `href`;
   - mostrar el título en dos líneas como máximo, sin `truncate`, con el texto completo en `title`.

   `KpiGrid` DEBE usar `auto-fit` con un ancho mínimo, para que ningún título se recorte entre 1024 y 1920 px (U19).
3. `EmptyState` DEBE tener cuatro variantes, todas con una acción opcional:
   - `clear`: "Nada pendiente", con check;
   - `no-data`: "Sin datos aún";
   - `filtered`: "Ningún resultado con estos filtros", con "Limpiar filtros";
   - `unavailable`: motivo y Reintentar.
4. Al cerrar el spec DEBE quedar un solo componente de KPI. `StatsCard`, `StatisticCard`, los tres `MetricCard`, el bloque en línea de Incidentes y `DashboardKpiCard` se retiran. `KpiGrid` de Reportes se reescribe sobre `KpiCard`.

### R7. `DataTable` sobre `@tanstack/react-table`
1. `DataTable` DEBE ofrecer:
   - ordenación por columna (controlada desde la URL, R10), con `aria-sort`;
   - cabecera fija;
   - fila que abre su detalle (enlace o `onRowOpen`), accesible con el teclado;
   - una paginación única, que sustituye a `shared/TablePagination.tsx`, con el texto "Mostrando x–y de n";
   - un `caption` accesible;
   - ninguna cabecera vacía: una columna de acciones lleva un nombre oculto.
2. Cada columna DEBE declarar un ancho mínimo y una prioridad (1–3). Con container queries de Tailwind 4, las de prioridad 3 se ocultan por debajo de 1280 px de contenedor y las de prioridad 2 por debajo de 1024. Lo oculto sigue visible en el detalle.
3. Ninguna página DEBE tener scroll horizontal entre 1024 y 1920 px. Las rejillas con columna lateral usan `minmax(0,1fr)` (U08).
4. `DataTable` DEBE integrar R5: skeleton en `loading`, `EmptyState` en `empty` y conservar las filas en un refetch.
5. El detalle de una fila se abre en `Drawer` (R8), no en un panel en línea que estrecha la tabla (U26).

### R8. `Dialog`, `Drawer`, `FormField` y `DetailList`
1. DEBE existir un solo `Dialog` (`ui/dialog.tsx`, con la misma API y props nuevas opcionales) y un solo `Drawer` (anchos `sm`, `md` y `lg`). Sustituyen a las 7 implementaciones. Ambos llevan:
   - `role="dialog"` o `"alertdialog"`;
   - `aria-modal`;
   - `aria-labelledby` apuntando a su título;
   - pie de acciones fijo.

   El comportamiento de teclado (resuelto en fix/utc-dates-profile-topbar) se conserva, y sus tests siguen en verde.
2. La cabecera de un `Drawer` DEBE nombrar el objeto con su nombre humano (placa, nombre de la ruta, tipo y fecha de la alerta), nunca con un UUID (U11).
3. `ConfirmDialog` DEBE cubrir las confirmaciones con o sin nota obligatoria (Resolver, Reabrir, Cancelar), con la nota validada en el campo.
4. `FormField` DEBE asociar la etiqueta, la ayuda y el error al control (`htmlFor`, `aria-describedby`, `aria-invalid`). El error sale debajo del campo, no encima de la etiqueta (U34).
5. `Select` e `Input` NO DEBEN poder renderizarse sin nombre accesible (axe `select-name`, U28). El tipo exige `label`, `aria-label` o que el control vaya dentro de un `FormField`.
6. `DetailList` DEBE producir un `<dl>` válido (`div > dt + dd`) y sustituir a `DetailField` (axe `definition-list`, U28).

### R9. Toast y mensajes de error
1. El toast DEBE:
   - usar `role="status"` con `aria-live="polite"` para éxito y advertencia, y `role="alert"` para error;
   - tener un botón Cerrar;
   - durar según la longitud del texto, entre 4 s y 10 s;
   - pausarse mientras tiene el foco o el puntero encima.

   La API `toast({ type, title, details })` no cambia.
2. Toda mutación DEBE mostrar sus errores con `apiErrorMessage` (código → mensaje → genérico, `utils/apiError.ts:114-134`). Al cerrar el spec no queda ningún `error.message` de Axios ni ningún mensaje construido a mano.
3. El catálogo de códigos DEBE vivir en un solo módulo por servicio, con el patrón "qué pasó + qué hacer". Los códigos de fleet definidos en el Design de `dispatch-assignment` (`VEHICLE_BOOKED`, `STALE_VERSION`…) se añadirán cuando la vista de despacho los use. Mientras tanto, su `message` en español pasa tal cual (`dispatch-assignment` R11.5).
4. Un mensaje del backend en inglés y sin código (por ejemplo "Cannot transition maintenance order status…") DEBE caer en el genérico por estado, nunca en el texto en inglés. Su traducción con la causa real (el odómetro) depende de que maintenance-service dé códigos (backend pendiente).
5. `ApiErrorState` DEBE decir qué no se pudo cargar y qué puede hacer el gestor ("Revisa tu conexión o inténtalo en unos minutos"), con Reintentar.

### R10. Estado en la URL
1. DEBE existir `useUrlState(schema)` sobre `useSearchParams`, con códecs tipados: texto, enum, lista de enums, entero, orden `campo:asc|desc` y fecha.
   - Los valores por defecto no se escriben en la URL.
   - Un valor desconocido se ignora.
2. Filtros, búsqueda, orden y página DEBEN vivir en la URL, con `replace`. El elemento abierto (`?alertId=`, `?incidentId=`, `?evidenceId=`, `?vehicleId=`, `?driverId=`, `?routeId=`, `?orderId=`, `?maintenanceOrderId=`) usa `push`. Cerrar el detalle vuelve atrás si se entró desde la lista; si no, quita el parámetro con `replace`.
3. Recargar o compartir la URL DEBE reproducir la misma vista: filtros, orden y detalle abierto. "Atrás" tras abrir un detalle DEBE volver a la lista con el mismo filtro (U21, T10 del guion de `05` §9).
4. La bandeja de SmartVision DEBE abrirse por defecto en "Abiertas", ordenada por severidad y antigüedad (U09).

### R11. `EntityLink`, `EntityName` y `EntitySelect`
1. Toda mención a un objeto en una pantalla migrada DEBE ser un `<EntityLink kind id />` que abre su detalle por la URL de R10. Los tipos son: vehículo, conductor, ruta, orden, alerta, incidente, evidencia y OT (U12).
2. `useEntityName(kind, id)` DEBE resolver el nombre humano con datos que ya existen:
   - vehículo: la placa;
   - conductor: el nombre de iam, cruzado por correo como en `driverNames.ts:6-24`, o el correo si no hay nombre;
   - usuario: el nombre, por `id` o por `auth0Subject` (`UserResource.java:17`);
   - actor de sistema (`incident:<uuid>`): "Incidente 286b6522", con su enlace;
   - ruta: el título;
   - orden: la dirección.

   NUNCA DEBE mostrar un subject de Auth0, "#-" ni "Conductor #n". El último recurso es "Conductor sin nombre (correo)" o "Vehículo 10 (sin placa)".
3. `acknowledgedBy`, `resolvedBy` y `reopenedBy` DEBEN pintarse con `EntityName` (U14).
4. `EntitySelect` (combobox con búsqueda, por nombre humano) DEBE sustituir a los campos que piden IDs a mano:
   - "Vehículo ID" (`MaintenancePage.tsx:702,888`);
   - "Técnico ID" (`:708`);
   - "ID numérico del usuario responsable" (`AssignResponsibleDialog.tsx:66-78`);
   - los filtros "Conductor/Ruta/Orden ID" del Historial (U13).

   Las listas que usa ya existen (`GET /api/v1/vehicles`, `/drivers`, `/routes`, `/orders`, `/users`).
5. Cuando el BFF devuelva los nombres (backend pendiente, U14), `useEntityName` DEBE preferirlos sin cambiar su API.

### R12. Navegación por trabajos y layout
1. El menú DEBE agruparse por los trabajos del gestor (`05` §6), con las rutas actuales sin cambiar:
   - **Hoy:** Dashboard;
   - **Atender:** Alertas IA, Evidencias, Incidentes;
   - **Planificar y despachar:** Rutas, Órdenes;
   - **Flota:** Vehículos, Conductores, Mantenimiento;
   - **Analizar:** Reportes;
   - **Pie:** Soporte, Perfil, Configuración y Cerrar sesión.

   Los nombres y la agrupación se fijan en **[D4]**.
2. "Despacho" se añade al grupo **Planificar y despachar** en el paso 3, cuando la vista exista. "Dashboard" pasa a llamarse "Atención" en el paso 4, cuando la pantalla responda a ese nombre. Ningún enlace apunta a algo que todavía no existe.
3. La entrada activa DEBE marcarse con `aria-current="page"` y con algo más que el color (peso y barra lateral).
4. El contenido DEBE poder usarse de 1024 a 1920 px sin scroll horizontal de página: `main` con `min-w-0` y las rejillas con `minmax(0,1fr)`.
5. La topbar y el aviso de perfil incompleto se quedan como los deje fix/utc-dates-profile-topbar. Este spec solo los coloca en el layout nuevo.
6. *(Prioridad baja.)* Por debajo de 1024 px, el menú DEBERÍA plegarse a iconos con nombre accesible (U29). El móvil no es un objetivo.

### R13. Migración incremental, sin big-bang
1. Las primitivas DEBEN llegar en PRs propios con sus tests, sin cambiar ninguna pantalla salvo la primera que las consume.
2. Cada pantalla se migra en un PR propio. Ese PR sustituye sus badges, KPI, cabecera, estados, tabla, filtros, enlaces, formatos y diálogos, y **borra** los componentes locales que reemplaza. El orden está en Tasks.
3. La vista de despacho (paso 3) PUEDE empezar cuando esté fusionado el núcleo (PRs 1–5 de Tasks). Las migraciones de pantallas siguen en paralelo.
4. Cada PR de pantalla DEBE cerrar con:
   - su fixture SSR sin red y con 503;
   - el grep de hex y paleta cruda de R1.5;
   - el grep de copy de R3.5;
   - axe sin violaciones `critical` ni `serious` en esa página.
5. El código muerto que confunde DEBE borrarse: `src/modules/{vehicles,drivers,routes}` (salvo `fleet.types.ts`, que se mueve a su feature) y el `ChangeStatusDialog` de mantenimiento, que no se usa (`05` §4.2).
6. Ningún PR cambia contratos con el backend ni añade endpoints.

### R14. Verificación
1. **axe.** 0 violaciones `critical` y `serious` en las 13 páginas del gestor, ejecutando axe-core 4.10.2 en Chrome como en `05` §4.3. Si se aprueba **[D1]**, además en CI sobre el HTML SSR de los fixtures.
2. **Contraste AA.** El test de tokens de R1.2. axe no puede medir los contrastes con transparencias (los "incompletos" de `05` §4.3), así que esos se revisan en Chrome con la herramienta de contraste.
3. **Responsive.** A 1024, 1280 y 1440 px (y 1920 como control), en cada página:
   - `scrollWidth ≤ clientWidth` en el documento y en `main`;
   - ningún título de KPI ni de columna recortado (`scrollWidth ≤ clientWidth` del nodo).

   Se comprueba con un script de Chrome DevTools anotado en el PR.
4. **Fixtures SSR de todos los estados.** Cada primitiva en cada estado que admite: `loading`, `offline`, `error`, `error` con datos, `empty`, `ok`, `ok` viejo, degradado y `Measured` no medido o no aplica. Cada pantalla migrada, sin red y con 503. Con `node:test` y `renderToStaticMarkup`, siguiendo el patrón de `tests/ola0-dashboard-ui.test.mjs`.
5. **Teclado.** Los tests de Escape y foco del fix siguen en verde sobre `Dialog` y `Drawer`. Tabular por `DataTable` abre la fila con Enter.
6. **Prueba con un gestor real** tras el paso 2, con el guion de `05` §9:
   - prueba de 5 s;
   - tareas T1, T2, T4 y T10, más el resto como línea base;
   - SUS.

   Criterios propios de este paso:
   - T4 en ≤ 3 clics sin callejón, gracias a `EntityLink`;
   - en T10, "Atrás" y la recarga conservan el filtro;
   - ningún momento de duda "¿cero real o no sé?".

   El éxito de la prueba de 5 s (nombrar 2 de las 3 urgencias) es criterio del paso 4 (dashboard), no de este. Aquí solo se registra como línea base.

## Reconciliación con las olas

Estados de la matriz (a):
- **hecho**, con su PR (frontend #20/#21, backend #50–#56, iac #17);
- **dispatch-assignment** (R…), por el spec del backend `dispatch-assignment`, aprobado;
- **absorbido** (R…), por este spec;
- **se queda en su ola**;
- **descartado**, con su motivo.

### (a) Plan original (`00-resumen-y-plan.md` §6) → estado

| ID | Cambio (resumen) | Estado | Dónde / nota |
|---|---|---|---|
| F0.1 | Fusionar detalle y fila de la alerta | hecho | FE #20 (`2ff9ea3`) |
| F0.2 | Traducir tipos de alerta, evidencia y estados; mensajes del backend en los toasts | hecho + resto **absorbido** | FE #20 (`6b839f9`, `3671bba`). Siguen crudos los tipos de incidente y de OT, y los mensajes sin código (U16) → **R3.2, R9** |
| F0.3 | Deshabilitar "Crear incidente" en una alerta resuelta; borrar diálogos sin uso | hecho | FE #20 (`ab87d65`, `5035ba2`) |
| F0.4 | Dos confianzas con nombre propio; "No evaluado" en DEGRADED | hecho | FE #20 (`aa2e202`). Lo sustituyeron B1.3 y F1.1 |
| F0.5 | Selectores compatibles con el spec de asignación | hecho | FE #20 (`18142dd`, `cfe2575`, `248dfab`, `956ac4c`), con la enmienda de `simplify-route-assignment` |
| F0.6 | `degradedSections`; KPI nulable; sin respaldo `list.length` | hecho + patrón **absorbido** | FE #20 (`d6d6d6b`), solo en el dashboard. Su generalización a todas las pantallas (U02) → **R5, R6.2** |
| F0.7 | `maxBarSize`, ceros visibles, vacío frente a no disponible, contraste de badges | hecho + resto **absorbido** | FE #20 (`d6d6d6b`), solo en el dashboard. El contraste fuera del dashboard (U28) → **R1, R2**. Las etiquetas ocultas de Recharts (U18) → dashboard |
| F0.8 | Umbrales vacíos como `null`; Zod | hecho | FE #20 (`7d850f6`) |
| B1.1 | `OperationalContextResource` + detalle de alerta e incidente en el BFF | hecho | BE #53 |
| B1.2 | `vision_services` real | hecho | BE #50 |
| B1.3 | `fraud_risk` y confianzas nulables | hecho | BE #50 (report-service, BE #51) |
| B1.4 | `failure_code`, `degradation_reasons`, `ocr_status` | hecho | BE #50 |
| B1.5 | Códigos y parámetros en lugar de prosa en inglés | hecho | BE #50 |
| B1.6 | Contexto al escalar; `capture_context_id` | hecho | BE #52 |
| B1.7 | Incidente → alerta por outbox | hecho | BE #54 (verificado en `05` §8b) |
| B1.8 | Auditoría, reabrir, 409 con código | hecho | BE #50. Falta el historial de la alerta: reabrir borra la resolución (U34) → backend pendiente |
| B1.9 | Coherencia legacy/dimensional | hecho, con resto pendiente | BE #50. Siguen las contradicciones del análisis 26 y de la alerta 1 (U10) → backend pendiente |
| F1.1 | `<AiAnalysisCard>` en las tres vistas | hecho | FE #21. Su jerarquía y su ruido (U11) → **R3.3, R8.2** |
| T1.x | Contrato lista ⊆ detalle; transiciones por botón; wire contract | hecho | BE #50 y #53, FE #21 (`tests/alert-detail-bff*.test.*`, `smartvision-analysis-v4.test.ts`) |
| I1.1 | Trail de Textract y Rekognition; `ai_ocr_enabled` | hecho | iac #17 |
| Q2.0 | Saneamiento de conflictos antes de las restricciones | dispatch-assignment | R1 |
| B2.1 | `@Transactional`, `@Version`, bloqueo, 409 con código | dispatch-assignment | R3 |
| D2.1 | EXCLUDE con `tstzrange`; índice parcial; PK en `route_orders` | dispatch-assignment | R2 |
| B2.2 | Reserva por ventana; horas obligatorias | dispatch-assignment | R5 (en fases, [D1] de ese spec) |
| B2.3 | Reemplazar, quitar, mover y cancelar | dispatch-assignment | R4 |
| B2.4 | `POST /desktop/dispatch/availability` | dispatch-assignment | R7 |
| B2.5 | Enums como STRING | hecho | BE #56 (R8 de ese spec) |
| B2.6 | Licencia, tipo de vehículo, volumen | dispatch-assignment, en parte | R10: vigencia y columnas. La compatibilidad categoría ↔ tipo y el volumen quedan fuera de ese spec (R10.3, R10.4), sin fuente de datos |
| F2.1 | Vista `/dispatch`, horas, reasignación, alta de conductor | se queda en su ola | Paso 3 (despacho UI), sobre las primitivas de este spec. El PR mínimo de horas en `CreateRouteDialog` va en `dispatch-assignment` (PR 9, [D1]). **Conflicto C5:** el alta de conductor por el gestor no la cubre ningún spec de backend |
| T2.x | Test concurrente y rechazo de inserción | dispatch-assignment | R2.7; tareas 7 y 11 |
| B3.1 | Outbox maintenance → fleet (`vehicle_unavailabilities`) | dispatch-assignment | R6, adelantado desde la Ola 3 |
| B3.2 | Entrega delivery → fleet por outbox | dispatch-assignment | R9, adelantado desde la Ola 3 |
| B3.3 | Bloque `attention` y conteos con `COUNT` | se queda en su ola | Paso 4 (dashboard) |
| F3.1 | Layout del dashboard, barra segmentada, top N, filtros en la URL | se queda en su ola; una parte **absorbida** | Layout, `StatusBreakdown` y top N → paso 4. Los filtros en `useSearchParams` (T5) → **R10**. Tokens `fill` y orden semántico → **R1, R2.6** |
| B3.4 | Completar tareas, `cancel_reason`, guardias de costo | se queda en su ola | Paso 5 (mantenimiento) |
| B3.5 | Catálogo y líneas de OT con precio del servidor | se queda en su ola | Paso 5, pendiente de la decisión de país, moneda y flota (§8.5) |
| B3.6 | Lecturas de medidor + `@Scheduled` | se queda en su ola | Paso 5 |
| F3.2 | Quitar monto y moneda; líneas por SKU; selector de vehículo | se queda en su ola; una parte **absorbida** | Líneas, monto y moneda → paso 5. El selector de vehículo y de técnico → **R11.4**, porque hoy acepta el vehículo 999, que no existe (U13) |

**Totales (a), 38 ítems:**
- 21 hechos, 3 de ellos con un resto absorbido;
- 10 en `dispatch-assignment`, uno de ellos en parte;
- 7 se quedan en su ola, 2 de ellos con una parte absorbida;
- 0 descartados enteros. Solo se descartan, de momento, el volumen y la compatibilidad categoría ↔ tipo de B2.6, por falta de datos y por la decisión de país pendiente.

### (b) Hallazgos de la auditoría (U01–U38) → destino

Leyenda de destinos:
- **UF**: este spec;
- **fix-FE**: `fix/utc-dates-profile-topbar`;
- **fix-BE**: `fix/utc-timestamps-and-vehicle-check`;
- **DA**: `dispatch-assignment` (backend) y el despacho UI del paso 3;
- **DSH**: dashboard, paso 4;
- **MNT**: mantenimiento, paso 5;
- **BE-p**: backend pendiente, sin spec todavía.

| ID | Hallazgo (resumen) | Destino principal | Además |
|---|---|---|---|
| U01 | Horas de incidentes +5 h | fix-BE (`Instant`) + fix-FE (parser) | UF R4.2 consume el parser |
| U02 | "Sin datos" se pinta como 0 o "No hay…" | **UF R5, R6** | — |
| U03 | El dashboard no dice qué atender | DSH + B3.3 | UF aporta `KpiCard` con `href` (R6.2) y los filtros en la URL (R10) |
| U04 | Reasignar un vehículo averiado: callejón | DA (R4.1, R6.5–R6.6) + despacho UI | Que el detalle del vehículo permita "Operativo" con una OT abierta: no lo cubre fix-BE (su validación es solo la existencia del vehículo al crear una OT); va con DA R6 (mantenimiento → fleet) |
| U05 | No se puede planificar mañana | DA (R2, R5; PR 9 de horas) + despacho UI | — |
| U06 | "En ruta" significa "asignado" | DA (R5.2: `ON_ROUTE` = ejecutando) | UF R3.8: no se crea una etiqueta derivada (conflicto C4) |
| U07 | Diálogos sin teclado | fix-FE (Escape y foco) | **UF R8.1**: consolidar las 7 implementaciones, más `role`, `aria-labelledby` y anchos |
| U08 | SmartVision desborda en horizontal | **UF R7.3, R12.4** | — |
| U09 | Bandeja sin orden ni filtro por defecto; "HIGH + CRITICAL" | **UF R10.4, R3.2** | La "Última alerta" a `text-3xl` → R6.2 |
| U10 | Señales contradictorias en el análisis | BE-p (resto de B1.9) | — |
| U11 | Detalle de alerta repetitivo, con UUID y "Proveedor (obsoleto)" | **UF R3.3, R8.2** | Agrupar los "No aplica" repetidos de `AiAnalysisCard` en la migración de SmartVision |
| U12 | Las relaciones no son navegables | **UF R11.1** | Las rutas del vehículo y los conductores con "Rutas asignadas" → despacho UI. Que el incidente DRIVER muestre su alerta y su foto → BE-p |
| U13 | IDs tecleados a mano; OT para el vehículo 999 | **UF R11.4** | La existencia del vehículo al crear OT y programación la valida fix-BE (404/422 `VEHICLE_NOT_FOUND`); los selectores son UF R11.4 |
| U14 | Personas por correo, ID o subject | **UF R11.2–R11.3** | Nombres servidos por el BFF → BE-p (R11.5 los aprovecha) |
| U15 | 404 de `/users/me`; Configuración en skeleton | fix-FE | — |
| U16 | Códigos y mensajes crudos o en inglés | **UF R3.2, R9** | Códigos de error en maintenance-service → BE-p |
| U17 | Cuatro formatos de fecha y dos de dinero | **UF R4** | — |
| U18 | Etiquetas de Recharts ocultas | DSH (`StatusBreakdown`) | — |
| U19 | Títulos de KPI recortados | **UF R6.2** | El layout de la fila de atención → DSH |
| U20 | Topbar falsa | fix-FE | UF R12.5 solo la coloca en el layout |
| U21 | La URL no guarda la alerta ni los filtros | **UF R10** | — |
| U22 | Planes de mantenimiento invisibles | MNT + B3.4–B3.6 | — |
| U23 | No hay alta de conductor | BE-p (invitación por el gestor; conflicto C5) | El botón y el formulario → despacho UI |
| U24 | Reportes siempre fallidos y con jerga "gold" | BE-p (report-service y analytics: periodos sin datos, reintento) | Copy del error → UF R3.3, R9 |
| U25 | Guardar la asignación: 9 escrituras no atómicas | DA (R3: cada escritura en una transacción) + despacho UI (progreso) | Una operación "guardar plan" atómica no está en ningún spec → BE-p, a decidir en el paso 3 |
| U26 | Órdenes por id, sin ruta ni fecha; detalle en línea | **UF R7** (orden, columnas, `Drawer`) | Columna de ruta y aviso C1 → despacho UI |
| U27 | Tarjetas de ruta sin hora, con CTA ambiguo y "CANCELLED" | DA + despacho UI | "CANCELLED" → UF R2 |
| U28 | axe: `select-name`, contraste, `dl` y `th` vacíos | **UF R1, R7.1, R8.5–R8.6** | — |
| U29 | Móvil a 390 px | **UF R12.6** (prioridad baja) | Si no cabe en el spec, se descarta: el gestor trabaja con portátil |
| U30 | Rendimiento percibido; el refetch vacía la tabla | **UF R5.4** | Conteos en el servidor (T4) → DSH/B3.3 |
| U31 | Incidentes sin fecha ni antigüedad; resolver sin nota; género | **UF R7, R3.7, R11.2** | Nota o motivo obligatorio al resolver en incident-service → BE-p |
| U32 | No se puede pedir una nueva captura | BE-p (comando de recaptura + app) | — |
| U33 | La confirmación promete "crear" y vincula | **UF R3.6** | — |
| U34 | Reabrir borra el historial; error no asociado al campo | BE-p (historial de la alerta) | `FormField` → UF R8.4 |
| U35 | 16 badges, 8 KPI, 7 paneles, 2 tamaños de h1 | **UF R2, R6, R8** | — |
| U36 | Toast sin `aria-live` y errores construidos de 5 maneras | **UF R9** | — |
| U37 | Unas 75 líneas sin tilde | **UF R3.5** | — |
| U38 | Incidente, incidencia, pedido, orden | **UF R3.1** | — |

**Totales (b), 38 hallazgos por destino principal:**
- 21 en UF;
- 4 en los fixes en curso (U01, U07, U15 y U20);
- 5 en DA (U04, U05, U06, U25 y U27);
- 2 en DSH (U03 y U18);
- 1 en MNT (U22);
- 5 en BE-p (U10, U23, U24, U32 y U34);
- 0 descartados. U29 se descarta solo si no cabe.

### Conflictos entre el plan y la auditoría, y cómo se resuelven

- **C1. Color por severidad.** 01 §6 mapea la severidad de la alerta con un desplazamiento (`ai_alerts.severity HIGH → crítico`) y la del incidente sin él (`HIGH → advertencia`). La auditoría (U35) pide lo contrario: la misma palabra con el mismo color.
  - *Propuesta:* mapear por valor en todos los dominios (R2.2).
  - **[D2]**.
- **C2. Lo que ya implementó la Ola 0 contra 01 §6.** F0.7 dejó HIGH en rojo y CRITICAL en morado (`DashboardStatusBadge.tsx:10-17`, `SeverityBadge.tsx:15-16`). 01 §6 propone CRITICAL en rojo y HIGH en naranja.
  - *Propuesta:* los tokens de R1 sustituyen esos tonos. El morado desaparece y el rojo queda solo para crítico.
- **C3. Las pruebas automáticas de accesibilidad.** 01 §7 dejaba axe "si se aprueba". La auditoría (§7.3) lo pone como criterio de aceptación.
  - *Propuesta:* axe manual en Chrome siempre, y en CI si se aprueba **[D1]**.
- **C4. "Asignado" frente a "En ruta".** La auditoría (U06, `05` §5.1) propone una etiqueta derivada "Asignado". `dispatch-assignment` R5.2 (aprobado) cambia el significado de `ON_ROUTE` a "ejecutando ahora", y entonces "En ruta" pasa a ser correcto.
  - *Propuesta:* no crear la etiqueta derivada (R3.8). U06 se resuelve con DA.
- **C5. El alta de conductor por el gestor.** F2.1 la incluía en el frontend de la Ola 2. 03 §6 J1 y U23 muestran que necesita backend: la invitación en Auth0, un estado `PENDING_ACTIVATION` y un contrato nuevo de `POST /drivers`. `dispatch-assignment` lo deja fuera ("Fuera de alcance").
  - *Propuesta:* un spec de backend pequeño ("driver-onboarding") antes del paso 3, o sacar el alta del paso 3. Este spec no lo bloquea.
- **C6. Los filtros en la URL (T5).** El plan los dejaba en F3.1, con el dashboard (Ola 3). La auditoría los necesita desde la bandeja y desde los enlaces.
  - *Propuesta:* se adelantan a este spec (R10).
- **C7. La topbar, el perfil y el foco.** La auditoría los mandaba a ux-foundations (U07, U15, U20). Se están corrigiendo antes, como fix.
  - *Propuesta:* este spec depende de esos fixes ya fusionados y no los duplica. El PR 3 de Tasks espera a que se fusione el fix.

## Decisiones (resueltas el 2026-11-30: se adoptan las recomendaciones)

- **[D1] axe automático.**
  - *Recomendación:* añadir `axe-core` y `jsdom` como `devDependencies` y ejecutar `axe.run` sobre el HTML SSR de cada fixture en `npm test`.
    - No llega al bundle.
    - Detecta en cada PR los `select-name`, `definition-list` y `empty-table-header` que hoy solo se ven auditando a mano.
    - No mide contraste ni foco, que siguen en R1.2 y R14.5.
  - *Alternativa:* solo axe manual en Chrome por PR, como en la auditoría. No añade nada a `package.json`, pero depende de la disciplina de cada PR.
- **[D2] Color de la severidad.**
  - *Recomendación:* por valor, igual en todos los dominios (CRITICAL rojo con octógono, HIGH naranja con triángulo, MEDIUM azul, LOW neutro). Una alerta "Alta" se ve igual que un incidente "Alto", aunque la alerta más grave no llegue a rojo.
  - *Alternativa:* relativo al dominio, como en 01 §6. La severidad máxima de cada dominio sale en rojo, a costa de que "Alta" tenga dos colores.
- **[D3] Formato de números y moneda.**
  - *Recomendación:* el formato por defecto de `Intl` con `es-PE`: "1,450.00" y "S/ 1,450.00". Es el que ya pinta el dashboard, no exige código propio y coincide con el uso comercial en Perú.
  - *Alternativa:* "S/ 1 450,00", con un formateador propio.
- **[D4] Nombres y agrupación del menú.**
  - *Recomendación:* la estructura de R12.1, con estos nombres:
    - "SmartVision IA" pasa a "Alertas IA";
    - "Historial de Análisis" pasa a "Evidencias" y queda como entrada propia del grupo **Atender**;
    - "Dashboard" se mantiene hasta el paso 4.
  - *Alternativa:* lo que propone `05` §6, con el historial como pestaña dentro de Alertas IA. Ahorra una entrada, pero mueve una página que hoy tiene enlaces propios (`?evidenceId=`).

## Fuera de alcance

- Lo que corrigen fix/utc-dates-profile-topbar y fix/utc-timestamps-and-vehicle-check (U01, U15, U20 y el teclado de U07).
- El layout del dashboard de atención, `StatusBreakdown`, el top N y el bloque `attention` (paso 4).
- La vista `/dispatch`, la agenda del vehículo y del conductor, y las acciones de reemplazo y cancelación (paso 3).
- El modelo de la OT: líneas por SKU, catálogo, planes y medidores (paso 5).
- La búsqueda global como paleta (Ctrl/⌘+K). Se reevalúa tras la tarea T10 de la prueba con un gestor.
- El tema oscuro, i18n, Storybook y el diseño para móvil (más allá de R12.6).
- Cualquier cambio de backend. Lo que se necesita va como BE-p en la matriz (b): nombres en el BFF, códigos de error de maintenance, historial de la alerta, recaptura, nota al resolver el incidente y alta de conductor.
