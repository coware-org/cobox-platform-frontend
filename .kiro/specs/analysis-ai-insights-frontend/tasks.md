# Implementation Plan

- [x] 1. Tipar e integrar el contrato del servicio
  - [x] 1.1 Definir los tipos de petición/respuesta de Insights en `features/reports/types`
  - [x] 1.2 Añadir `generateInsights` a `reportsService` usando el cliente autenticado existente
  - Requirements: R1, R2, R3

- [x] 2. Preparar las filas del historial para la petición
  - [x] 2.1 Mapear los campos del modelo de vista al contrato `AnalysisRowResource`
  - [x] 2.2 Ordenar una copia por `createdAt` descendente y limitar a 300 sin mutar la lista mostrada
  - [x] 2.3 Añadir pruebas unitarias para mapeo, límite, orden y fechas ausentes o inválidas
  - Requirements: R1, R3

- [x] 3. Añadir la experiencia de Insights al historial
  - [x] 3.1 Añadir botón manual y estados de carga, error y reintento
  - [x] 3.2 Renderizar resumen, hallazgos/severidades, recomendaciones, métricas, fuente, modelo, fecha y alcance en un panel
  - [x] 3.3 Deshabilitar la solicitud sin filas/en carga y limpiar resultados al cambiar filtros
  - [x] 3.4 Añadir pruebas de renderizado y comportamiento de estados
  - Requirements: R1, R2

- [x] 4. Verificar regresión
  - [x] 4.1 Ejecutar tests, lint y build; los tests y build pasan, ESLint de los archivos modificados no reporta errores. El lint global reporta errores en otros archivos ajenos al cambio.
  - Requirements: R1, R2, R3
