# Reglas del repositorio

## Contexto

- Music Room es un monorepo pnpm.
- Backend: NestJS 11, TypeORM, PostgreSQL, JWT, Spotify OAuth y Socket.IO.
- Frontend: Next.js 16.2.9 App Router, Zustand y Spotify Web Playback SDK.
- Antes de trabajar, leer `ARCHITECTURE.md` y `docs/NEXT_STEPS.md`.
- Diagnosticar la implementacion real antes de modificar.
- Mantener cambios minimos y coherentes con la arquitectura actual.

## Reglas permanentes

- Usar exclusivamente pnpm.
- Namespace Socket.IO de salas: `/rooms`.
- Autenticacion Socket.IO con `auth: { token }`.
- Cada usuario reproduce con su propia cuenta Spotify Premium.
- Music Room no captura, descarga, extrae ni retransmite audio.
- No sincronizar anuncios.
- No hardcodear localhost, IP local ni dominios `trycloudflare.com`.
- No mostrar ni registrar secretos, tokens, credenciales, emails privados ni headers Authorization.
- No hacer commit ni push sin permiso explicito.
- Actualizar pruebas cuando cambie comportamiento.
- No modificar PostgreSQL ni TypeORM hasta solicitud explicita del usuario.
- Las entidades y migraciones de salas se diseniaran posteriormente junto con el usuario.

## Comandos de validacion

```bash
pnpm --filter backend exec tsc --noEmit
pnpm --filter frontend exec tsc --noEmit
pnpm --filter backend test
pnpm --filter frontend test
pnpm --filter frontend lint
pnpm --filter backend build
pnpm --filter frontend build
```
