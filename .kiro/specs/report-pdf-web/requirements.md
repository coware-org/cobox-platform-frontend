# Requirements Document

## Introduction

Los reportes congelados (spec `report-snapshots-web`) se ven en la app pero no se pueden descargar ni enviar. Esta feature agrega el PDF de cada run (F3, ADR-011 ajustado): report-service pide el PDF a un renderer interno, que abre una **ruta de impresion** del frontend con los valores congelados ya inyectados y guarda el resultado en S3 versionado. La web aporta esa ruta de impresion, que dibuja con los mismos componentes que la vista del reporte, y un visor y descarga del PDF dentro del reporte.

Endpoints (coware-org/cobox-platform-backend, rama `feat/report-pdf`): `GET /api/v1/reports/runs/{id}/document` (estado del PDF), `POST /api/v1/reports/runs/{id}/document` (pedirlo otra vez) y `GET /api/v1/reports/runs/{id}/pdf` (archivo). No se agregan otros.

## Requirements

### Requirement 1: Ruta de impresion
**Objective:** Como renderer, quiero una pagina que dibuje un reporte solo con los datos que le inyecto, para producir un PDF identico a la vista de la app sin sesion ni llamadas a la API.

#### Acceptance Criteria

1. WHEN se abre `/print/reports` THEN el sistema SHALL leer el documento de `window.__COBOX_REPORT__` con la forma `{ run, values, driverNames }` que usa la API de reportes.
2. THE ruta SHALL quedar fuera de la autenticacion y SHALL NOT llamar a ningun endpoint: sin documento inyectado muestra "Sin datos de reporte" y no dibuja nada mas.
3. WHEN hay documento THEN el sistema SHALL dibujar la cabecera y la vista de la plantilla con los mismos componentes que `/reports/:runId`, sin enlaces ni controles interactivos.
4. WHEN la tabla de conductores se imprime THEN el sistema SHALL usar los nombres de `driverNames` y, si falta uno, "Conductor #id"; SHALL NOT consultar fleet ni iam.
5. WHILE se imprime THE sistema SHALL dibujar los graficos sin animacion.
6. WHEN la vista termino de dibujarse (fuentes cargadas y graficos medidos) THEN el sistema SHALL poner `window.__COBOX_REPORT_READY__ = true`.
7. WHEN se imprime THEN el sistema SHALL evitar cortar una tarjeta o un grafico entre dos paginas.

### Requirement 2: PDF dentro del reporte
**Objective:** Como gestor, quiero ver y descargar el PDF de un reporte, para enviarlo a direccion o a un cliente.

#### Acceptance Criteria

1. WHEN se abre un run COMPLETED THEN el sistema SHALL consultar el estado de su PDF y mostrar: "Generando PDF" si esta PENDING, "Ver PDF" y "Descargar PDF" si esta RENDERED, y el motivo con "Reintentar" si esta FAILED.
2. WHILE el PDF este PENDING THE sistema SHALL volver a consultar su estado cada 5 segundos, hasta un maximo de 3 minutos.
3. WHEN el gestor pulsa "Ver PDF" THEN el sistema SHALL mostrar el PDF en un visor dentro de la app (PDF.js) con paginacion y zoom, igual en todos los navegadores.
4. WHEN el gestor pulsa "Descargar PDF" THEN el sistema SHALL descargar el archivo con el nombre que envia el backend.
5. WHEN el gestor pulsa "Reintentar" THEN el sistema SHALL enviar `POST /document` y pasar a "Generando PDF".
6. IF el estado responde 503 THEN el sistema SHALL ocultar la seccion del PDF (no esta activado en ese entorno); IF responde 404 THEN SHALL ofrecer "Generar PDF".

### Requirement 3: Logica pura verificable
**Objective:** Como equipo, queremos que la lectura del documento inyectado y el estado del PDF sean funciones puras con tests.

#### Acceptance Criteria

1. THE sistema SHALL implementar como funciones puras: la lectura y validacion del documento inyectado (incluido el mapeo de ids a `string`) y el paso de la respuesta de estado a lo que muestra el panel del PDF.
2. THE sistema SHALL cubrirlas con `node:test` en `tests/`, incluyendo documento ausente, documento sin run COMPLETED, nombres faltantes, y los estados 404, 503, PENDING, RENDERED y FAILED.
3. WHEN se ejecutan `npm run test`, `npm run lint` y `npm run build` THEN el sistema SHALL pasarlos sin errores nuevos.
