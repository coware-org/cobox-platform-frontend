# Diseño técnico: autorregistro de clientes

## Overview

El alta de cliente reutiliza la autenticación Auth0, el formulario de perfil
existente y `PUT /api/v1/users/me`. El formulario permite crear el perfil inicial
o editar uno existente sin exigir una lectura previa del perfil; la confirmación
cierra la sesión y regresa al login.

El límite crítico es separar la intención de signup de cliente y conductor.
Ambos usan la misma aplicación web de Auth0, y la Action web actual asigna
`ROLE_DRIVER` al signup de conductor. Un parámetro de intención explícito evita
que el alta cliente active esa asignación.

### Goals

- Dar una opción de registro cliente junto a login y signup de conductor.
- Crear o actualizar el perfil usando el contrato ya implementado.
- Evitar asignar `ROLE_DRIVER` al signup cliente.
- Mantener intacto login normal y signup móvil.
- No añadir ni eliminar endpoints.

### Non-Goals

- Cambiar el backend, el esquema de perfil o el contrato de `PUT /api/v1/users/me`.
- Crear un formulario de perfil distinto al existente.
- Cambiar el destino post-login de los roles.

## Architecture

### Existing Architecture Analysis

- `LoginForm` ya separa login normal de signup de conductor mediante
  `loginWithRedirect`, `screen_hint=signup` y una intención local pendiente.
- `profileService`, `useAccountProfile`, `useUpdateProfile` y `ProfileForm`
  implementan lectura y actualización del perfil. La página de alta no depende
  del GET: una cuenta nueva puede no tener permiso para consultarlo antes de
  crear el perfil.
- `ProfileForm` ya valida nombres/apellidos, teléfono, correo y foto mediante
  `toProfilePayload`.
- La Action post-login desplegada asigna `ROLE_DRIVER` a signup web identificado
  por `screen_hint=signup`; debe recibir y comprobar una marca adicional para
  distinguir el signup de conductor del cliente.

### High-Level Architecture

```mermaid
sequenceDiagram
  participant V as Visitante
  participant UI as Login y alta cliente
  participant A as Auth0
  participant P as Perfil CoBox

  V->>UI: Registrarse como cliente
  UI->>A: Signup con tipo cliente y returnTo
  A-->>UI: Callback a alta cliente
  V->>UI: Completa o confirma datos
  UI->>P: PUT /api/v1/users/me
  P-->>UI: Perfil guardado con ROLE_CLIENT
  UI-->>V: Confirmación y «Regresar a inicio»
  V->>A: Logout con returnTo /auth/login
  A-->>UI: Login
```

### Technology Alignment

- Se conserva React, React Router, React Query, Auth0 React SDK y Axios ya
  usados por la aplicación.
- `loginWithRedirect` admite parámetros de autorización personalizados; la marca
  de intención se envía como un parámetro original en `authorizationParams`.
- La Action post-login lee los parámetros del authorize request en
  `event.request.query`.
- No se introducen dependencias ni endpoints.

### Key Design Decisions

1. **Reutilizar el formulario sin GET previo.** La página compone una identidad
   inicial desde Auth0 y reutiliza `ProfileForm` y `useUpdateProfile`. El PUT
   existente crea o actualiza el perfil. Opcionales vacíos se omiten para no
   borrar teléfono o foto de un perfil ya existente.
2. **Distinguir explícitamente los signups.** Los botones de conductor y cliente
   enviarán una intención distinta junto a `screen_hint=signup`. La Action
   asignará `ROLE_DRIVER` solo con la intención de conductor; los logins normales
   y el signup cliente no cumplirán esa condición. La ruta móvil continúa
   permitida por su client ID actual.
3. **No confiar en el rol antes del guardado.** La página de signup se protege
   con autenticación, no con `ROLE_CLIENT`, porque el backend asigna el rol al
   crear el perfil mediante el PUT.

## System Flow

La ruta de retorno se conserva de forma independiente para cliente y conductor,
y se consume al montar su formulario. Login normal limpia cualquier intención y
no lleva `screen_hint=signup`. La página compone sus valores iniciales desde
Auth0 y envía directamente el PUT existente.

## Components and Interfaces

### Autenticación

- `LoginForm`: añade «Registrarse como cliente»; inicia signup Auth0 y guarda
  destino/intención cliente.
- `authRedirect`: define la ruta y estado pendiente del signup de cliente sin
  interferir con el estado pendiente del conductor.
- `Auth0ProviderWithNavigate` y `RootRedirect`: conservan el retorno correcto
  tras el callback de Auth0.
- Action `Assign Cobox Driver Role`: modifica su condición web para exigir
  `screen_hint=signup` y la intención de conductor. El signup cliente no asigna
  el rol driver. El tenant se actualiza mediante una nueva versión desplegada y
  el binding existente se verifica sin reordenar Actions.

### Perfil

- Nueva ruta y página de alta cliente, disponible a usuario autenticado.
- La página compone identidad inicial desde Auth0 y muestra `ProfileForm`; el
  servicio existente envía el payload a `PUT /api/v1/users/me`.
- El alta omite teléfono vacío y foto para conservar los opcionales de un perfil
  que ya exista.
- Al guardar correctamente, la página reemplaza el formulario por confirmación
  y logout con `returnTo` apuntando a `/auth/login`.
- Los errores del PUT se muestran en el formulario, sin mostrar éxito.

### Contrato de datos

| Método | Endpoint | Request | Resultado |
| --- | --- | --- | --- |
| PUT | `/api/v1/users/me` | `email`, `firstName`, `lastName`, `phone?`, `profilePhotoUrl?` | Crea o actualiza perfil y asigna ROLE_CLIENT según contrato |

## Error Handling

- Sin sesión: redirigir al login; no enviar llamadas de perfil.
- La página de alta no ejecuta GET previo; un permiso de lectura no condiciona el
  upsert del endpoint existente.
- Errores de validación o PUT: mostrar error y permitir reintento; no indicar
  éxito.
- Logout: volver a la URL local `/auth/login`, ya autorizada para los orígenes de
  desarrollo y producción configurados.

## Security Considerations

- El correo enviado al backend procede de la identidad Auth0, no de un campo
  editable.
- El token JWT sigue siendo provisto por `Auth0TokenBridge` al cliente Axios.
- El rol `ROLE_CLIENT` lo asigna el endpoint existente; el cliente no envía roles,
  IDs internos ni subjects.
- La intención de signup no constituye autorización por sí misma; solo evita
  que la Action de conductor confunda el signup de cliente con el de conductor.

## Testing Strategy

- Node tests: botones y parámetros de login/signup; selección de ruta cliente;
  payload y validación de perfil; resultado de éxito y errores.
- Servicio: verificar `PUT /api/v1/users/me`, JWT y campos permitidos; verificar
  que no haya POST ni endpoint nuevo.
- Auth0: comprobar que signup driver asigna driver, signup client no asigna
  driver, signup móvil conserva comportamiento y login normal no asigna roles.
- E2E: crear/actualizar perfil cliente en entorno de test y comprobar el logout a
  `/auth/login`.
