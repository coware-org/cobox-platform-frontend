# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Active Specifications

- `simplify-route-assignment` — Simplificar el flujo de asignacion de rutas y vehiculos. Unifica los 4 modales de `RoutesPage` en un solo dialogo, reduce `RouteCard` de 6 a 2 botones y hace idempotente el guardado. **Restriccion dura (solo dentro de este spec): no agregar ni eliminar endpoints.** Enmendado el 2026-11-30 para alinearlo con las reglas del backend; el despacho con disponibilidad, reemplazo y cancelacion necesita endpoints nuevos y va en un spec propio.
  - Spec: `.kiro/specs/simplify-route-assignment/`
- `report-snapshots-web` — Reemplazar las 6 pestanas de Reportes (contadores de eventos) por reportes congelados por plantilla y periodo, leidos solo de `GET /api/v1/reports/runs/{id}`. Solo consume los 4 endpoints de reportes de coware-org/cobox-platform-backend#43.
  - Spec: `.kiro/specs/report-snapshots-web/`
- `report-pdf-web` — PDF de los reportes congelados: ruta `/print/reports` (sin sesion ni red, dibuja el documento que inyecta el renderer) y visor PDF.js con descarga en el reporte.
  - Spec: `.kiro/specs/report-pdf-web/`
- `report-ai-web` — Resumen del reporte (IA con cifras verificadas o reglas) y anomalias estadisticas en la vista y en el PDF; lee `narrative` de `GET /api/v1/reports/runs/{id}`, sin endpoints nuevos.
  - Spec: `.kiro/specs/report-ai-web/`
- `smartvision-domain-alignment` — Ola 1 del diagnostico de Smart Vision IA, Historial de analisis e Incidentes. El spec vive en el backend (es transversal a ai-validation, incident-service, desktop-bff, report-service e iac); este repo implementa la parte web (PR 6, tareas 19-21): detalle de alerta y de incidente leidos del BFF con `context`, `<AiAnalysisCard>` con `Measured<T>` en las tres vistas, riesgo de fraude como categoria (`fraudRisk`), diccionario de `message_code`, degradaciones y servicios de vision, boton Reabrir y codigos 409 en los toasts.
  - Spec: `coware-org/cobox-platform-backend`, `.kiro/specs/smartvision-domain-alignment/` (rama `develop`)
- `ux-foundations` — **Aprobado e implementado (2026-11-30)** (PRs 1-13; menu plegable bajo 1024 px descartado). Paso 2 (Ola U) del diagnostico de UI del gestor: base transversal para el despacho, el dashboard de atencion y las ordenes de taller. Tokens semanticos con contraste AA calculado, un unico mapa de estados (`StatusBadge`), glosario y repaso de copy, formato es-PE/America/Lima, estados de datos estandar (null != 0), primitivas propias en `src/components/ui` (sin shadcn: `KpiCard`, `PageHeader`, `EmptyState`, `DataTable` sobre `@tanstack/react-table`, `Dialog`/`Drawer`, `FormField`, toast accesible), estado en la URL, `EntityLink`/`EntitySelect` y menu agrupado por trabajos. Migracion pantalla por pantalla, sin big-bang. Depende de `fix/utc-dates-profile-topbar`. Sin endpoints nuevos.
  - Spec: `.kiro/specs/ux-foundations/`

## Workflow

Este proyecto sigue Spec-Driven Development con TDD. Los artefactos viven en `.kiro/specs/<feature>/` y cada fase requiere aprobacion humana antes de avanzar:

1. `spec-init` -> 2. `spec-requirements` -> 3. `spec-design` -> 4. `spec-tasks` -> 5. `spec-impl`

## Commits

Todo commit (de personas y de agentes) sigue `docs/commit-conventions.md`: Conventional Commits con tipos de Angular, en ingles, cabecera de 65 caracteres como maximo y commits atomicos que compilan y pasan los tests. Los PRs van contra `main`.

@docs/commit-conventions.md

## Comandos

- `npm run dev` — servidor de desarrollo (puerto 5173, strictPort)
- `npm run build` — `tsc -b` + `vite build`
- `npm run lint` — ESLint
- `npm run test` — `node --test` sobre `tests/*.test.ts` y `tests/*.test.mjs`

## Convenciones

- Sin i18n: los labels de usuario van hardcodeados en espanol dentro de los componentes.
- IDs del backend son `number`; la capa de UI los expone como `string` (ver mappers en `services/*Service.ts`).
- Tests de logica pura con `node:test` + `node:assert/strict`, importando los `.ts` con extension explicita (ver `tests/evidence-flow.test.ts`).
