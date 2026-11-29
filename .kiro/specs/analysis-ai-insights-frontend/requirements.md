# Requirements — analysis-ai-insights-frontend

## Contexto

El endpoint `POST /api/v1/reports/insights` de `report-service` genera conclusiones bajo demanda a partir de las filas del Historial de Análisis y los filtros aplicados. Esta especificación cubre su integración en `cobox-platform-frontend`; no modifica servicios backend ni agrega endpoints.

## Decisiones aprobadas

- La solicitud se inicia manualmente con un botón en `/evidence-analyses`.
- Se envían las filas correspondientes a los filtros actuales, con un máximo de 300; si hay más, se seleccionan las 300 más recientes por `createdAt`.
- Los resultados se muestran en un panel dentro del historial.
- Un cambio de filtros invalida visualmente el resultado anterior.

## Requirements

### R1. Solicitar conclusiones del historial

1. La página `/evidence-analyses` SHALL permitir al gestor solicitar Insights de forma manual.
2. El frontend SHALL enviar a `POST /api/v1/reports/insights` las filas de análisis disponibles para los filtros actuales y el mapa de filtros aplicado.
3. Si hay más de 300 análisis, el frontend SHALL enviar los 300 con `createdAt` más reciente sin cambiar el orden mostrado en la tabla.
4. El cuerpo SHALL seguir el contrato del backend: `analyses` con `status`, `evidenceType`, `driverId`, `driverName`, `routeId`, `routeTitle`, `vehiclePlate`, `confidence`, `fraudScore`, `verdict`, `recommendation`, `reasonCodes`, `labels`, `createdAt`; `filters` es opcional.
5. La llamada SHALL usar el cliente de reportes existente y propagar el JWT mediante su interceptor.
6. El botón SHALL estar deshabilitado cuando no haya análisis que enviar o mientras se genere una solicitud.

### R2. Mostrar respuesta y estados

1. La respuesta SHALL tipar y mostrar `summary`, `findings` (`title`, `detail`, `severity`), `recommendations`, `metrics`, `source`, `model`, `generatedAt` y `scope`.
2. El panel SHALL distinguir las fuentes `AI` y `RULES` y SHALL mostrar la severidad de cada hallazgo (`INFO`, `WARNING`, `CRITICAL`).
3. Durante la llamada, el frontend SHALL mostrar un estado de carga.
4. Si la llamada falla, SHALL mostrar un error recuperable y permitir reintentar.
5. Si cambian los filtros, el resultado previo SHALL dejar de mostrarse como correspondiente al nuevo conjunto.
6. Si no hay análisis, SHALL indicar que se requiere al menos una fila y SHALL no enviar una petición vacía.

### R3. Acceso y límites

1. La integración SHALL permanecer dentro de la vista protegida existente para `ROLE_MANAGER`.
2. El frontend SHALL NOT agregar ni eliminar endpoints.
3. La selección de hasta 300 filas y el renderizado SHALL preservar el funcionamiento y orden actual de la tabla.

## Fuera de alcance

- Cambios al backend, a `report-service` o al contrato HTTP.
- Generación automática, chat, persistencia o caché de Insights.
- Cambios en la pestaña de métricas de `/reports`.
- Cambios en filtros, paginación o carga del Historial de Análisis.
