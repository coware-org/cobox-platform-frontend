# Design Document

## Datos
- `ReportNarrative` (types): `source`, `summary`, `highlights`, `anomalies` (`metric`, `label`, `unit`, `value`, `baseline`, `direction`, `score`, `historyPeriods`), `modelId`, `fallbackReason`, `numbersChecked`, `generatedAt`. `ReportRunDetail.narrative?: ReportNarrative | null`.
- `model/mappers.ts`: `toNarrative(raw)`. Pasa los numeros que lleguen como texto a `number` y descarta las anomalias mal formadas. Lo usan la API y `readPrintDocument`.

## Presentacion (`model/narrative.ts`, puro)
- `narrativeBadge(n)` devuelve `{ label, detail }`: "Redactado con IA" con "Cifras verificadas contra el reporte (N comprobadas)", o "Resumen automatico" con `fallbackReason`.
- `anomalyLine(a)`: "Pedidos cancelados: 12, por encima de lo habitual (0)". Usa `formatValue` con la unidad.
- `shouldPollNarrative(detail, now)`: run COMPLETED, sin narrativa y menos de 2 min desde `completedAt`.

## Componentes
- `NarrativePanel` (tarjeta con `report-print-block`): insignia de origen, resumen, puntos y seccion "Fuera de lo habitual". En impresion no hay tooltip y el detalle del origen va como texto pequeno.
- `ReportRunPage`: Header -> NarrativePanel -> PDF -> plantilla. `useReportRun` consulta tambien con `shouldPollNarrative`.
- `PrintReportPage`: Header -> NarrativePanel -> plantilla.

## Tests
`tests/report-ai.test.ts`.
