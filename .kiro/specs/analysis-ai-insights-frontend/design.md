# Design — analysis-ai-insights-frontend

## Overview

Integrar bajo demanda `POST /api/v1/reports/insights` en la página protegida `/evidence-analyses`. Se reutilizan `reportApiClient` para la llamada autenticada y `EvidenceAnalysesPage` para reunir las filas filtradas y presentar el resultado. No se agregan endpoints ni dependencias.

## Contrato verificado

Solicitud (`GenerateInsightsResource`):

- `analyses`: arreglo requerido con máximo 300 entradas.
- `filters`: mapa opcional.
- Cada entrada acepta `status`, `evidenceType`, `driverId`, `driverName`, `routeId`, `routeTitle`, `vehiclePlate`, `confidence`, `fraudScore`, `verdict`, `recommendation`, `reasonCodes`, `labels`, `createdAt`.

Respuesta (`InsightsResource`):

- `summary`, `findings[]` (`title`, `detail`, `severity`), `recommendations[]`, `metrics`, `source`, `model`, `generatedAt`, `scope` (`analyses`, `incidents`).
- `severity`: `INFO | WARNING | CRITICAL`; `source`: `AI | RULES`.
- Las métricas tipan agregados de análisis, rankings y snapshot de incidencias según `InsightMetrics` del backend.

## Diseño técnico

1. Extender `src/features/reports/types/index.ts` con los tipos de petición y respuesta, alineados con los recursos Java del backend.
2. Añadir `reportsService.generateInsights(request)` en `src/features/reports/services/reportsService.ts`, usando `reportApiClient.post('/reports/insights', request)`.
3. En `EvidenceAnalysesPage`, derivar la carga desde `analyses` (la lista ya filtrada por los filtros actuales). Crear una copia ordenada por `createdAt` descendente y tomar hasta 300; no mutar la lista ni alterar el orden de la tabla.
4. Mapear las propiedades de vista disponibles al DTO de petición: `confidence` y `fraudScore` se conservan sin reescalado; veredicto y recomendación proceden de `dimensional`; motivos combinan los códigos conocidos y desconocidos; etiquetas proceden de `detectedLabels`.
5. Añadir botón manual y panel de resultados en la página del historial. Mantener estado local de carga/error/resultado; limpiar el resultado al cambiar filtros y deshabilitar el botón durante carga o con cero filas.
6. Mostrar resumen, hallazgos con severidad, recomendaciones, métricas, fuente, modelo, fecha y alcance. Evitar renderizar datos opcionales inexistentes como `undefined`.

## Archivos previstos

- `src/features/reports/types/index.ts`
- `src/features/reports/services/reportsService.ts`
- `src/features/evidence-analyses/pages/EvidenceAnalysesPage.tsx`
- Tests nuevos o existentes en `tests/` para el mapeo de petición/recorte de 300 filas y el renderizado del panel.

## Pruebas

- Verificar que la petición conserva campos y filtros correctamente.
- Verificar el límite de 300, el orden descendente por fecha, el comportamiento con fechas inválidas/ausentes y que el arreglo fuente no se muta.
- Verificar estados de carga, error/reintento, resultado con fuente `AI` o `RULES`, y limpieza al cambiar filtros.
- Ejecutar `npm run test`, `npm run lint` y `npm run build`.

## Seguridad y compatibilidad

- `reportApiClient` propaga el JWT existente; la ruta del historial ya requiere `ROLE_MANAGER`.
- No se persisten resultados ni se envían datos fuera de las filas y filtros aprobados.
- No se cambia el contrato del backend ni las rutas existentes.
