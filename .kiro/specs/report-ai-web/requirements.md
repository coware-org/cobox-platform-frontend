# Requirements Document

## Introduction

Cada run congelado trae ahora una **narrativa** y sus **anomalias** (F4, coware-org/cobox-platform-backend, rama `feat/report-narrative`). La narrativa la redacta el modelo de lenguaje con cifras ya calculadas; el backend verifica que cada numero del texto exista en el reporte y, si no, usa una narrativa por reglas. Las anomalias son estadisticas (mediana y MAD sobre los periodos anteriores), no del modelo. Esta feature las muestra en la vista del reporte y en el PDF.

Endpoints: no hay endpoints nuevos. `GET /api/v1/reports/runs/{id}` agrega el campo `narrative`, y el documento de impresion (`window.__COBOX_REPORT__`) tambien lo incluye.

## Requirements

### Requirement 1: Resumen del reporte
**Objective:** Como gestor o direccion, quiero leer la conclusion del periodo antes que los numeros, para saber donde mirar.

#### Acceptance Criteria

1. WHEN un run COMPLETED tiene `narrative` THEN el sistema SHALL mostrar, antes de los indicadores, el resumen y hasta 5 puntos destacados.
2. WHEN `narrative.source` es `LLM` THEN el sistema SHALL indicar "Redactado con IA" y que sus cifras fueron verificadas contra el reporte; WHEN es `RULES` THEN SHALL indicar "Resumen automatico" y mostrar `fallbackReason` como detalle.
3. WHEN un run COMPLETED aun no tiene narrativa THEN el sistema SHALL mostrar "Generando resumen..." y SHALL volver a consultar el run cada 3 segundos durante 2 minutos desde `completedAt`.
4. IF tras 2 minutos sigue sin narrativa THEN el sistema SHALL dejar de consultar y mostrar el reporte sin resumen.

### Requirement 2: Anomalias
**Objective:** Como gestor, quiero ver que indicadores se salieron de lo habitual, para investigar a tiempo.

#### Acceptance Criteria

1. WHEN la narrativa trae anomalias THEN el sistema SHALL listarlas con el indicador, el valor del periodo, el valor habitual (mediana) con la misma unidad y el sentido (por encima o por debajo).
2. WHEN no hay anomalias THEN el sistema SHALL indicar "Sin anomalias respecto de los periodos anteriores".
3. THE sistema SHALL explicar que una anomalia es un valor muy alejado de los periodos anteriores (detectado estadisticamente, no por IA).

### Requirement 3: PDF y logica pura
**Objective:** Como equipo, queremos el mismo resumen en el PDF y la logica cubierta por tests.

#### Acceptance Criteria

1. WHEN se imprime un run con narrativa THEN el sistema SHALL incluir el resumen y las anomalias en `/print/reports`, sin tooltips ni controles.
2. THE sistema SHALL implementar como funciones puras el mapeo de `narrative` y su presentacion (etiqueta de origen, textos de anomalias), y la decision de seguir consultando, cubiertas con `node:test`.
3. WHEN se ejecutan `npm run test`, `npm run lint` y `npm run build` THEN el sistema SHALL pasarlos sin errores nuevos.
