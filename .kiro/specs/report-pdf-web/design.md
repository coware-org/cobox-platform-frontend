# Design Document

## Overview

Dos piezas en `src/features/reports`:

1. **Ruta de impresion** `/print/reports` (`PrintReportPage`), fuera de `RoleGuard`. Lee el documento inyectado, lo valida con `model/printDocument.ts` y dibuja `ReportHeader` y la vista de la plantilla en modo impresion. Cuando termina, se declara lista.
2. **Panel del PDF** (`ReportPdfPanel`) en `ReportRunPage`: estado, visor PDF.js (`PdfViewer`), descarga y reintento.

## Modo impresion

- `PrintModeContext` (booleano). Con `true`, `BreakdownChart` y `TrendChart` pasan `isAnimationActive={false}`, `ReportHeader` oculta los enlaces y `DriverTable` no muestra los controles de orden.
- Las vistas aceptan `driverNames?: Map<string, string>`. Si llega, no se usa `useDriverNames`, de modo que la impresion no hace ninguna peticion.
- Ancho completo de la pagina A4 (los margenes los pone el renderer), fondo blanco y tabla de conductores compacta de ancho fijo. Las tarjetas y los graficos llevan `break-inside: avoid`.
- Listo: `document.fonts.ready` → dos `requestAnimationFrame` → 300 ms para que `ResponsiveContainer` mida → `window.__COBOX_REPORT_READY__ = true`.

## Datos

- `model/mappers.ts`: `toRun` y `toValue`, movidos desde el servicio para usarlos sin axios (API e impresion comparten el mismo mapeo).
- `model/printDocument.ts`: `readPrintDocument(raw)` devuelve `{ detail, driverNames }` o `null` si no hay documento, el run no esta COMPLETED o faltan valores.
- `model/pdfPanel.ts`: `pdfPanelState({ httpStatus, document })` devuelve `hidden | none | pending | rendered | failed`.

## Servicios y hooks

- `reportRunsService.getDocument(id)`, `requestDocument(id)` y `getPdf(id)`. Este ultimo devuelve un `ArrayBuffer` y el nombre de archivo de `Content-Disposition`.
- `useReportDocument(id, enabled)`: consulta cada 5 s mientras este PENDING, con tope de 3 min desde `requestedAt`. `useRequestReportDocument` es la mutacion que invalida esa consulta.

## Visor

`PdfViewer` carga `pdfjs-dist` 6.4.299 bajo demanda (import dinamico, para no aumentar el bundle inicial). El worker se resuelve con `?url` de Vite. Dibuja una pagina en un `canvas`, con anterior y siguiente y zoom del 50 % al 200 %. La descarga reutiliza el `ArrayBuffer` con un enlace a un `blob:`.

## Testing

`tests/report-pdf.test.ts` sobre `printDocument` y `pdfPanel`. Prueba de extremo a extremo local: renderer real + ruta de impresion en Vite + valores de un run, comparando con `pdftotext` que cada valor formateado aparece en el PDF (criterio F3 "PDF identico a la app").
