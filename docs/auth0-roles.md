# Roles con Auth0

La autorización por rol se resuelve a partir de un claim de Auth0, no desde la
base de datos de IAM ni desde la Management API. Este documento describe el
contrato del claim y la configuración del tenant que hay que aplicar a mano.

## Claim de roles

El claim vive en el espacio de nombres `https://cobox/roles` y es una lista de
cadenas. Los valores llevan el prefijo `ROLE_`:

| Valor del claim | Significado |
| --- | --- |
| `ROLE_MANAGER` | Acceso al panel de gestión |
| `ROLE_DRIVER` | Acceso al panel de conductor |
| `ROLE_CLIENT` | Sin acceso operativo |

El catálogo es **cerrado**. `normalizeRole` normaliza el valor (mayúsculas,
espacios y prefijos `ROLE_` repetidos, como `ROLE_ROLE_MANAGER`) y después lo
busca en el catálogo: si no aparece, devuelve `null` y el rol se descarta. Un
rol desconocido no se propaga, no se renombra y no produce error.

## Dónde se consume

El claim se lee en los dos tokens, y cada capa lee el suyo:

| Capa | Token | Consumidor |
| --- | --- | --- |
| Frontend | ID token | `useCoboxRoles()` y `RoleGuard` |
| Backend | Access token | `CoboxJwtAuthenticationConverter` |

Los dos tokens deben llevar el claim. Si solo lo lleva el ID token, el frontend
muestra la sección pero el backend responde 403; si solo lleva el access token,
ocurre lo contrario. Es la causa más habitual de desacuerdo entre capas.

El frontend lee `useAuth0().user` (`Auth0ProviderWithNavigate` pide
`openid profile email`), nunca el access token.

## Configuración del tenant (manual, solo dashboard)

Nada de esto se puede expresar desde el repositorio. Son pasos del dashboard de
Auth0 y quedan fuera de la revisión de código.

1. **Crear los roles** `ROLE_MANAGER`, `ROLE_DRIVER` y `ROLE_CLIENT` en el
   tenant, con ese nombre exacto. `normalizeRole` conserva las mayúsculas, así
   que `role_manager` o `Role_Manager` no coinciden con el catálogo.
2. **API `https://api.coboxsv.dev`**: activar **RBAC** y fijar **Token
   Dialect** en *Add Permissions in the Access Token*. Sin RBAC el access token
   no transporta los roles y `CoboxJwtAuthenticationConverter` no encuentra nada.
3. **Registro público:** como cada registro público de esta aplicación es un
   conductor, configura Auth0 para conceder únicamente `ROLE_DRIVER` a esas
   cuentas. El backend exige ese rol para `POST /api/v1/drivers`; el cliente no
   envía ni puede elegirlo. No asignes `ROLE_MANAGER` en el flujo público: un
   operador autorizado lo asigna al administrador inicial desde Auth0. No se
   implementa una pantalla de promoción; requiere primero un endpoint protegido
   en el backend.
4. **Acción *Post Login*** que escriba el claim en los dos tokens, con
   `api.idToken.setCustomClaim` **y** `api.accessToken.setCustomClaim`. El
   espacio de nombres y la clave deben coincidir con `ROLES_CLAIM`
   (`https://cobox/roles`).
5. **Desplegar las Actions y confirmar que están enlazadas a su disparador.**
   Una Action sin desplegar no hace nada en silencio y no devuelve ningún error,
   así que el síntoma es siempre «los roles no llegan» sin causa aparente.

## Usuarios existentes

Los cambios de roles no se aplican a tokens ya emitidos. Después de asignar un
rol en Auth0, el usuario debe iniciar sesión para recibir tokens actualizados.
La configuración debe incluir `https://cobox/roles` tanto en el ID token
(visibilidad y rutas del frontend) como en el access token (autorización backend).

## Divergencia conocida

`iam-service` puede devolver roles internos en el perfil, pero el frontend
muestra y autoriza roles únicamente desde el claim de Auth0. El backend conserva
la autorización definitiva usando el access token.

## Verificación

1. Iniciar sesión en el entorno conectado.
2. Decodificar el ID token y el access token (por ejemplo en
   [jwt.io](https://jwt.io)) y comprobar que `https://cobox/roles` aparece en los
   dos, con los valores con prefijo `ROLE_`.
3. Si solo aparece en uno, la Acción *Post Login* está escribiendo el claim en un
   solo token (paso 4).
4. Si no aparece en ninguno, la Acción no está desplegada o no está enlazada a
   su disparador (paso 5).
5. Cerrar sesión y volver a entrar: los claims solo se reevalúan en el login, no
   en la lectura de la sesión cacheada.

Las pruebas del repositorio no contactan con el tenant de Auth0. Cubren la
normalización, el descarte de roles fuera de catálogo y el orden del catálogo
con identidades ficticias.

```sh
npm test
npx tsc -b --noEmit
npx eslint src/app/auth tests/roles.test.ts
```

## Ficheros relacionados

| Fichero | Contenido |
| --- | --- |
| `src/app/auth/roles.ts` | Claim, catálogo cerrado, normalización y `useCoboxRoles()` |
| `src/app/auth/RoleGuard.tsx` | Guardia de autorización y panel 403 |
| `docs/auth0-user-profile.md` | Identidad del usuario en la barra superior y `/profile` |
