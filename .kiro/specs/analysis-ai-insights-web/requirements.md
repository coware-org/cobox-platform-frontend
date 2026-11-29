# analysis-ai-insights-web

Parte web de la spec `analysis-ai-insights` de cobox-platform-backend (requirements, design y elección de modelo viven allí).

## Requirements
1. El Historial de Análisis DEBE mostrar un panel «Conclusiones con IA» cuando haya filas.
2. Las conclusiones DEBEN generarse solo a pedido («Generar conclusiones»), nunca al refrescar el historial.
3. La petición DEBE enviar las filas visibles (máximo 300) y los filtros activos a `POST /api/v1/reports/insights`, sin `objectKey`, URL de foto ni texto OCR.
4. El panel DEBE mostrar resumen, indicadores (análisis leídos, porcentaje que requiere atención, sospecha de fraude e incidencias), hallazgos ordenados por severidad y recomendaciones.
5. DEBE indicar si las conclusiones vienen del modelo (`source = AI`) o de reglas (`RULES`), y advertir que hay que verificar antes de decidir.
6. DEBE avisar cuando los filtros o los datos cambiaron desde la última generación.

## Tasks
- [x] 1. `toInsightsRequest` y `parseInsightsResponse`, con tests `node:test` (R3, R4).
- [x] 2. `insightsService` y el hook de mutación `useAnalysisInsights` (R2).
- [x] 3. `AnalysisInsightsPanel` y su integración en `EvidenceAnalysesPage` (R1, R4–R6).

Estado: auto-generado en sesión nocturna; pendiente de revisión humana en el PR.
