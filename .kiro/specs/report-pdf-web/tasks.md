# Implementation Plan

- [x] 1. Logica pura y tests: `mappers`, `printDocument`, `pdfPanel` y `tests/report-pdf.test.ts` _Requisitos: 3_
- [x] 2. Modo impresion en graficos, cabecera, tabla y vistas, con nombres inyectados _Requisitos: 1.3-1.5, 1.7_
- [x] 3. `PrintReportPage` y ruta `/print/reports` fuera de la autenticacion, con la senal de listo _Requisitos: 1.1, 1.2, 1.6_
- [x] 4. Servicios y hooks del documento PDF _Requisitos: 2.1, 2.2, 2.5_
- [x] 5. `ReportPdfPanel` y `PdfViewer` (PDF.js) en `ReportRunPage` _Requisitos: 2_
- [x] 6. Verificacion: test, lint, build y PDF de extremo a extremo con el renderer _Requisitos: 3.3_
