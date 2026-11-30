# Requisitos: autorregistro de clientes

## Introducción

El login de CoBox permitirá que una persona se registre como cliente además de
conductor. El alta reutilizará el endpoint de perfil existente y conservará
separados ambos tipos de cuenta para no asignar a los clientes el rol de
conductor.

## Requisitos

### 1. Acceso y selección del tipo de cuenta

**Objetivo:** Como visitante, quiero elegir entre ingresar, registrarme como
conductor o registrarme como cliente, para iniciar el flujo correspondiente.

1. WHEN un visitante abre el login THEN la aplicación SHALL mostrar los botones
   «Ingresar», «Registrarse como conductor» y «Registrarse como cliente».
2. WHEN el visitante elige «Ingresar» THEN la aplicación SHALL iniciar un login
   normal sin activar el flujo de signup ni el alta de cliente.
3. WHEN el visitante elige «Registrarse como cliente» THEN la aplicación SHALL
   iniciar el signup de Auth0 y conservar el destino de retorno al alta de cliente.
4. WHEN Auth0 devuelve al usuario que inició el signup de cliente THEN la
   aplicación SHALL mostrar el alta de cliente y SHALL NOT tratarlo como un
   signup de conductor.

### 2. Alta o actualización del perfil de cliente

**Objetivo:** Como usuario autenticado, quiero completar mis datos de cliente,
para crear o actualizar mi perfil interno de CoBox.

1. WHEN el usuario llega al alta de cliente THEN la aplicación SHALL mostrar su
   correo autenticado y permitir completar nombres y apellidos obligatorios y
   teléfono opcional.
2. WHEN el usuario confirma datos válidos THEN la aplicación SHALL llamar
   `PUT /api/v1/users/me` con el correo autenticado, nombres, apellidos,
   teléfono y foto disponible cuando exista.
3. IF el usuario autenticado aún no tiene perfil interno THEN la aplicación
   SHALL permitir que el endpoint existente cree el perfil y asigne
   `ROLE_CLIENT`.
4. IF el usuario autenticado ya tiene perfil interno THEN la aplicación SHALL
   permitir que el mismo endpoint actualice ese perfil.
5. WHEN el endpoint responde con error THEN la aplicación SHALL mostrar un
   mensaje de error y SHALL permitir reintentar sin afirmar que el registro fue
   completado.
6. WHILE la solicitud de guardado está en curso THE la aplicación SHALL impedir
   envíos duplicados desde el formulario.
7. WHEN el endpoint confirma el guardado THEN la aplicación SHALL mostrar una
   confirmación de registro de cliente y el botón «Regresar a inicio».
8. WHEN el usuario pulsa «Regresar a inicio» THEN la aplicación SHALL cerrar su
   sesión y volver al login.

### 3. Aislamiento de roles y compatibilidad

**Objetivo:** Como operador de CoBox, quiero que el signup de cliente no otorgue
permisos de conductor, para mantener separados los tipos de cuenta.

1. WHEN el usuario inicia signup de cliente THEN el flujo SHALL evitar asignar
   `ROLE_DRIVER` por el hecho de usar Auth0 signup web.
2. WHEN el usuario inicia signup de conductor THEN el flujo existente SHALL
   continuar habilitando el registro de conductor.
3. WHEN la aplicación usa el signup móvil existente THEN la asignación móvil de
   `ROLE_DRIVER` SHALL conservar su comportamiento.
4. THE aplicación SHALL usar únicamente endpoints existentes para este flujo y
   SHALL NOT agregar ni eliminar endpoints.
