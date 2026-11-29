# auth0-flow-hardening-web

Origen: auditoría estática de Auth0 de la web y del mobile (2026-11-29). La parte mobile vive en cobox-platform-mobile (`.kiro/specs/auth0-flow-hardening-mobile`).

## Requirements
1. La app DEBE negarse a arrancar, con un mensaje claro, si falta `VITE_AUTH0_DOMAIN`, `VITE_AUTH0_CLIENT_ID` o `VITE_AUTH0_AUDIENCE`.
2. Cuando Auth0 no pueda renovar la sesión en silencio (`login_required`, `missing_refresh_token`, `invalid_grant`…) o la API responda 401, la app DEBE volver a Universal Login conservando la ruta actual. La petición NO DEBE salir sin `Authorization`.
3. La redirección por 401 NO DEBE entrar en bucle (como mucho una por minuto).
4. Un conductor en la web NO DEBE ver páginas que llaman a endpoints de gestión. DEBE ver un aviso para usar la app móvil. No se agregan ni quitan endpoints.
5. Tras el login, la app DEBE volver a la ruta interceptada, aceptando solo rutas internas.
6. NO DEBE quedar código de login por contraseña ni un token propio en `localStorage`.
7. La guía del tenant NO DEBE recomendar asignar `ROLE_MANAGER` automáticamente al registrarse.

## Tasks
- [x] 1. `readAuth0Config` y `.env.example`, con tests (R1).
- [x] 2. `getAccessToken` con errores tipados, `attachAuth` compartido y guarda anti-bucle, con tests (R2, R3).
- [x] 3. `DriverAppNoticePage` en `/driver` (R4).
- [x] 4. `returnToFromState` y `state.from` en los guardas, con tests (R5).
- [x] 5. Eliminar `authSlice`, `authService`, `useAuth`, `loginSchema` y el store de Redux (R6).
- [x] 6. `docs/auth0-roles.md`: alta manual de gestores y checklist de la SPA (R7).

## Fuera de alcance
- Guardas de rol en las lecturas de conductores de fleet-service (backend). Se reporta aparte.

Estado: auto-generado en sesión nocturna; pendiente de revisión humana en el PR.
