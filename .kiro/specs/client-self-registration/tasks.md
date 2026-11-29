# Plan de implementación

- [x] 1. Separar los flujos de login y registro por tipo de cuenta
- [x] 1.1 Añadir la opción de registro de cliente al login
  - Mostrar «Registrarse como cliente» junto con login y registro de conductor.
  - Mantener «Ingresar» como login normal sin `screen_hint=signup`.
  - Iniciar el signup de cliente con su intención y destino de retorno propios.
  - Conservar los destinos de callback existentes de conductor y cliente.
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 1.2 Aislar la asignación del rol conductor
  - Hacer que Auth0 distinga explícitamente el signup de conductor del de cliente.
  - Asignar `ROLE_DRIVER` solo al signup web de conductor.
  - Conservar la asignación para el signup móvil existente.
  - Verificar que signup cliente y login normal no activen la asignación de conductor.
  - _Requirements: 1.4, 3.1, 3.2, 3.3_

- [x] 2. Completar el alta de perfil cliente
- [x] 2.1 Reutilizar el formulario y el contrato del perfil existente
  - Mostrar el correo autenticado y los campos de nombres, apellidos y teléfono.
  - Precargar valores disponibles desde Auth0 sin exigir una lectura del perfil.
  - Crear o actualizar el perfil usando el PUT existente y su payload permitido.
  - Omitir opcionales vacíos para conservar datos internos existentes.
  - No enviar roles, IDs internos ni datos de identidad editables.
  - _Requirements: 2.1, 2.2, 2.3, 2.4_

- [x] 2.2 Resolver estados de carga y errores del alta
  - Evitar una lectura previa que puede fallar para un usuario sin perfil interno.
  - Mostrar errores del guardado y permitir reintentar sin mostrar éxito falso.
  - Impedir envíos simultáneos mientras la solicitud está activa.
  - _Requirements: 2.5, 2.6_

- [x] 3. Confirmar el registro y regresar al login
- [x] 3.1 Cerrar el flujo cliente después del guardado
  - Mostrar la confirmación solo tras una respuesta exitosa del endpoint.
  - Mostrar «Regresar a inicio» y cerrar la sesión al pulsarlo.
  - Volver al login mediante la URL de retorno autorizada.
  - _Requirements: 2.7, 2.8_

- [x] 4. Verificar la integración del flujo cliente
- [x] 4.1 Cubrir el contrato y las rutas con pruebas
  - Probar los tres botones y que login no active signup.
  - Probar el retorno a la pantalla cliente y la separación de intentos de signup.
  - Probar la llamada PUT, su payload, errores y éxito.
  - Ejecutar la suite de pruebas del proyecto y el build.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 3.1, 3.2, 3.3, 3.4_
