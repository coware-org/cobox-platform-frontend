# Requirements Document

## Introduction

La seccion Reportes muestra hoy seis pestanas (Incidentes, Operaciones, SmartVision IA, Mantenimiento, Flota y Entregas) con contadores de eventos de RabbitMQ (`*_EVENTS_TOTAL`, `*_STATUS_*_TOTAL`). Esos numeros no responden ninguna pregunta de negocio, no cuadran con el Dashboard y cambian cada vez que se abre la pagina, de modo que un reporte enviado a direccion el lunes no se puede reproducir el martes.

Esta feature reemplaza esas pestanas por **reportes congelados**: report-service genera, por plantilla y periodo cerrado, un run cuyos valores quedan fijos (`reporting.report_values`, inmutable en la base). La web lista esos runs, permite pedir uno a demanda y los muestra con una vista propia por plantilla, leyendo **solo** los valores congelados del run. Las plantillas de esta entrega son tres: Operacion semanal (gestor de flota), Nivel de servicio mensual (direccion o cliente B2B) y Estado del sistema e IA (evaluacion academica). Salud de flota queda fuera hasta que haya datos de mantenimiento.

Decisiones ya tomadas fuera de este documento: solo el rol MANAGER accede (lo impone report-service), los reportes se generan automaticamente y a demanda, y las pestanas actuales se retiran. La restriccion de endpoints es: la web solo consume `GET /api/v1/reports/templates`, `POST /api/v1/reports/runs`, `GET /api/v1/reports/runs` y `GET /api/v1/reports/runs/{id}` (coware-org/cobox-platform-backend#43); para mostrar el nombre de los conductores tambien lee dos endpoints existentes de gestion, `GET /api/v1/drivers` (fleet) y `GET /api/v1/users` (iam); no se agregan otros y se dejan de consumir los seis de metricas antiguas. Las conclusiones con IA del Historial de Analisis (`POST /api/v1/reports/insights`) no cambian.

Glosario: **run** es una generacion de un reporte; **periodo** es `[periodStart, periodEnd)` con `periodEnd` exclusivo; **offset** 0 es el periodo del reporte y -1, -2 los anteriores congelados para comparar; un **valor** es `(periodOffset, metric, dims, value, unit)` y `value` nulo significa "no se conoce".

## Requirements

### Requirement 1: Listado de reportes
**Objective:** Como gestor, quiero ver los reportes ya generados, para abrir el que necesito sin regenerarlo.

#### Acceptance Criteria

1. WHEN el gestor abre `/reports` THEN el sistema SHALL listar los runs ordenados por periodo descendente y, dentro del mismo periodo, por id descendente.
2. WHEN se lista un run THEN el sistema SHALL mostrar la plantilla, el periodo con fechas inclusivas (de `periodStart` a `periodEnd` menos un dia), el origen (Programado o A demanda), el estado y la fecha de generacion.
3. WHEN el gestor elige una plantilla en el filtro THEN el sistema SHALL listar solo los runs de esa plantilla.
4. WHEN hay varios runs COMPLETED del mismo periodo y plantilla THEN el sistema SHALL destacar el mas reciente como vigente y mostrar los anteriores como versiones reemplazadas.
5. IF no hay ningun run THEN el sistema SHALL mostrar un estado vacio que explique que los reportes semanales aparecen los lunes y los mensuales el dia 1, y que se pueden generar a demanda.

### Requirement 2: Generar un reporte a demanda
**Objective:** Como gestor, quiero generar un reporte de un periodo cerrado cuando lo necesite, para no esperar al programado o para rehacerlo tras una correccion de datos.

#### Acceptance Criteria

1. WHEN el gestor abre la accion "Generar reporte" THEN el sistema SHALL ofrecer las plantillas de `GET /api/v1/reports/templates` y, para la plantilla elegida, solo periodos ya cerrados: las ultimas 12 semanas (inicio en lunes) o los ultimos 12 meses (inicio el dia 1).
2. WHEN el gestor confirma THEN el sistema SHALL enviar `POST /api/v1/reports/runs` con la plantilla y el inicio del periodo y SHALL deshabilitar el control hasta recibir la respuesta.
3. WHEN la respuesta es 202 THEN el sistema SHALL mostrar el run en estado pendiente y SHALL consultarlo cada 3 segundos hasta que pase a COMPLETED o FAILED, con un maximo de 2 minutos.
4. WHEN el run pasa a COMPLETED THEN el sistema SHALL abrir su vista de reporte.
5. WHEN el run pasa a FAILED THEN el sistema SHALL mostrar el motivo devuelto en `failureReason`.
6. IF la respuesta es 400 THEN el sistema SHALL mostrar el mensaje del backend sin reintentar.
7. IF tras 2 minutos el run sigue pendiente THEN el sistema SHALL dejar de consultar y SHALL indicar que el reporte seguira generandose y aparecera en el listado.

### Requirement 3: Vista de un reporte congelado
**Objective:** Como gestor, quiero que un reporte muestre siempre los mismos numeros, para poder citarlo y compararlo sin que cambie.

#### Acceptance Criteria

1. WHEN el gestor abre un run COMPLETED THEN el sistema SHALL construir la vista exclusivamente con los valores de `GET /api/v1/reports/runs/{id}` y SHALL NOT consultar Dashboard, gold ni ningun otro endpoint para completar cifras (los nombres de conductor del requisito 4 no son cifras).
2. WHEN se muestra un run THEN el sistema SHALL mostrar en la cabecera la plantilla, el periodo, la fecha de generacion y la fecha de los datos (`dataBuiltAt`).
3. IF `dataStaleWarning` es verdadero THEN el sistema SHALL mostrar un aviso de que los datos tenian mas de 26 horas al generar el reporte.
4. IF el run reemplaza a otro (`supersedesRunId`) THEN el sistema SHALL indicarlo y permitir abrir la version anterior.
5. IF existe una version mas reciente del mismo periodo THEN el sistema SHALL avisar al abrir la version anterior y permitir ir a la vigente.
6. WHEN un valor es nulo THEN el sistema SHALL mostrar "No disponible" y SHALL NOT mostrarlo como cero.
7. WHEN una metrica por dimension no aparece en los valores THEN el sistema SHALL tratarla como cero (las filas por dimension solo se emiten cuando hay casos), salvo las severidades, que siempre vienen completas.
8. WHEN un valor tiene unidad `pct` THEN el sistema SHALL mostrarlo con dos decimales y el signo %; `hours` con una decimal y "h"; `seconds` con dos decimales y "s"; `count` como entero con separador de miles.
9. WHEN se abre un run PENDING o FAILED THEN el sistema SHALL mostrar su estado y, si fallo, el motivo, sin intentar dibujar la plantilla.

### Requirement 4: Plantilla Operacion semanal
**Objective:** Como gestor de flota, quiero ver la semana anterior frente a la previa y el desempeno por conductor, para decidir a quien asignar o retirar.

#### Acceptance Criteria

1. WHEN se muestra un run WEEKLY_OPERATIONS THEN el sistema SHALL mostrar como indicadores: pedidos creados, entregados, entregados a tiempo, tasa de entrega a tiempo, cancelados, rutas completadas, rutas a tiempo, tasa de rutas a tiempo, incidentes reportados y resueltos, rutas sin asignar al corte e incidentes abiertos al corte.
2. WHEN un indicador tiene valor en el offset -1 THEN el sistema SHALL mostrar la variacion contra la semana anterior en valor absoluto y, si la base no es cero, en porcentaje; para las tasas SHALL mostrar la diferencia en puntos porcentuales.
3. WHEN se muestran los incidentes THEN el sistema SHALL mostrar el desglose por severidad (LOW, MEDIUM, HIGH, CRITICAL) y por tipo.
4. WHEN se muestra la tabla de conductores THEN el sistema SHALL mostrar por conductor: entregas, entregas a tiempo, tasa a tiempo, rutas completadas, rutas a tiempo, incidentes reportados, evidencias en revision o recaptura y fraude sospechado, ordenable por cualquier columna y ordenada por entregas descendente por defecto.
5. WHEN la tabla identifica a un conductor THEN el sistema SHALL mostrar su nombre: el `firstName` y `lastName` del usuario de IAM (`GET /api/v1/users`) cuyo email coincide, sin distinguir mayusculas, con el del conductor de fleet (`GET /api/v1/drivers`) de id `dims.driver_id`.
6. IF el usuario no tiene nombre registrado THEN el sistema SHALL mostrar el email del conductor; IF el conductor no existe o falla alguna de las dos consultas THEN el sistema SHALL mostrar "Conductor #<id>" y SHALL dibujar el reporte igualmente.
7. THE sistema SHALL resolver el nombre al mostrar el reporte y SHALL NOT congelarlo: el nombre identifica a la persona y no es una cifra del reporte, y el modelo de datos no guarda datos personales.

### Requirement 5: Plantilla Nivel de servicio mensual
**Objective:** Como direccion o cliente B2B, quiero el nivel de servicio del mes y su tendencia, para reportar el cumplimiento.

#### Acceptance Criteria

1. WHEN se muestra un run MONTHLY_SERVICE THEN el sistema SHALL mostrar: tasa de entregas a tiempo, entregados con plazo, entregados a tiempo, tasa de rutas a tiempo, incidentes graves reportados y resueltos, tiempo medio de resolucion de graves y graves abiertos al cierre del mes.
2. WHEN el run contiene los offsets -1 y -2 THEN el sistema SHALL mostrar una tendencia de 3 meses de la tasa de entregas a tiempo y de la tasa de rutas a tiempo.
3. WHEN falta un mes anterior en los valores THEN el sistema SHALL mostrar la tendencia solo con los meses presentes y SHALL indicar que no hay datos del mes faltante.
4. WHEN se muestra la tasa de entregas a tiempo THEN el sistema SHALL explicar la regla en la propia vista: un pedido llega a tiempo si se entrego antes del fin estimado de su ruta, y los pedidos de rutas sin fin estimado no entran en la tasa.

### Requirement 6: Plantilla Estado del sistema e IA
**Objective:** Como responsable academico, quiero ver el volumen y la calidad de la validacion con IA del mes, como evidencia del funcionamiento del sistema.

#### Acceptance Criteria

1. WHEN se muestra un run MONTHLY_SYSTEM_AI THEN el sistema SHALL mostrar: analisis del mes, tasa de revision, tasa de degradados, fraude sospechado, latencia p50 y p95, alertas creadas y resueltas, con la variacion contra el mes anterior.
2. WHEN se muestra la distribucion de analisis THEN el sistema SHALL mostrar tres desgloses: por estado, por veredicto (incluido "Sin veredicto") y por origen de captura (incluido "Desconocido").
3. WHEN se muestra la cabecera THEN el sistema SHALL mostrar la fecha de los datos como indicador de la salud del pipeline.

### Requirement 7: Retiro de las metricas de eventos
**Objective:** Como gestor, quiero que Reportes no muestre contadores tecnicos, para no confundirlos con indicadores del negocio.

#### Acceptance Criteria

1. WHEN la feature esta desplegada THEN el sistema SHALL retirar las seis pestanas actuales y SHALL dejar de llamar a `/reports/incidents`, `/reports/operations`, `/reports/smartvision`, `/reports/maintenance`, `/reports/fleet` y `/reports/deliveries`.
2. WHEN la feature esta desplegada THEN el sistema SHALL conservar la entrada "Reportes" de la navegacion y la ruta `/reports`.
3. THE sistema SHALL conservar sin cambios las conclusiones con IA del Historial de Analisis.

### Requirement 8: Errores y permisos
**Objective:** Como gestor, quiero mensajes claros cuando algo falla, para saber si reintentar o pedir ayuda.

#### Acceptance Criteria

1. IF una llamada de reportes responde 403 THEN el sistema SHALL mostrar que la seccion es solo para gestion.
2. IF una llamada de reportes falla por red o 5xx THEN el sistema SHALL mostrar el estado de error compartido con la accion de reintentar.
3. IF `GET /api/v1/reports/runs/{id}` responde 404 THEN el sistema SHALL mostrar que el reporte no existe y volver al listado.

### Requirement 9: Logica pura verificable
**Objective:** Como equipo, queremos que la transformacion de valores a vista sea logica pura con tests, para que una cifra mal calculada no llegue a direccion.

#### Acceptance Criteria

1. THE sistema SHALL implementar como funciones puras, sin React ni red: la agrupacion de valores por offset, metrica y dimension; el calculo de variaciones; el formato por unidad; la seleccion de periodos cerrados; y la deteccion de version vigente.
2. THE sistema SHALL cubrir esas funciones con `node:test` en `tests/`, importando los `.ts` con extension explicita, incluyendo los casos de valor nulo, dimension ausente, base cero en la variacion, offsets faltantes y periodos de cambio de ano.
3. WHEN se ejecuta `npm run test`, `npm run lint` y `npm run build` THEN el sistema SHALL pasar los tres sin errores nuevos respecto de la linea base.
