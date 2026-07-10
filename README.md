# Music Room

Music Room es una aplicacion para iniciar sesion con Spotify, crear salas y reproducir musica desde el navegador usando la sesion propia de cada usuario.

El MVP usa Spotify Web Playback SDK para cuentas compatibles con Spotify Premium. Music Room no captura, descarga, retransmite ni redistribuye audio: cada usuario reproduce desde su propia cuenta y su propio dispositivo Spotify Connect en el navegador.

## Tecnologias

- Monorepo con pnpm.
- Backend: NestJS 11, TypeScript, TypeORM, PostgreSQL, JWT, Socket.IO y Spotify Web API.
- Frontend: Next.js 16 App Router, React, TypeScript, Zustand, Tailwind CSS y Socket.IO Client.

## Requisitos

- Node.js compatible con Next.js 16 y NestJS 11.
- pnpm 11.
- PostgreSQL.
- Una aplicacion en Spotify Developer Dashboard.
- Dos cuentas compatibles con Spotify Premium para probar sincronizacion end-to-end.

## Instalacion

```bash
pnpm install
```

Crea archivos locales a partir de:

- `packages/backend/.env.example`
- `packages/frontend/.env.example`

No agregues secretos reales a Git. `.env` y `.env.local` estan ignorados.

## Variables de entorno

Backend:

- `PORT`
- `NODE_ENV`
- `SPOTIFY_CLIENT_ID`
- `SPOTIFY_CLIENT_SECRET`
- `SPOTIFY_REDIRECT_URI`
- `JWT_SECRET`
- `DATABASE_URL`
- `CORS_ORIGIN`

Frontend:

- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_WS_URL`

## OAuth con Spotify

En Spotify Developer Dashboard configura el redirect URI del backend, por ejemplo:

```text
http://localhost:3001/auth/spotify/callback
```

Si usas un tunel temporal como Cloudflare Quick Tunnels, configura las
variables de entorno y los redirect/origins con la URL asignada en esa
sesion. No guardes URLs temporales reales en el codigo.

El backend valida `state` con una cookie HttpOnly temporal y la elimina al procesar el callback. Despues de intercambiar el codigo OAuth con Spotify, el backend emite un JWT interno de Music Room y lo guarda durante 60 segundos detras de un codigo temporal opaco de un solo uso.

El callback ya no envia el JWT en la URL. Redirige al frontend con:

```text
/auth/callback?code=CODIGO_TEMPORAL
```

El frontend llama:

```http
POST /auth/exchange
Content-Type: application/json
Accept: application/json

{ "code": "CODIGO_TEMPORAL" }
```

La respuesta incluye `{ "accessToken": "JWT_MUSIC_ROOM" }` con `Cache-Control: no-store` y `Pragma: no-cache`. El codigo temporal expira en 60 segundos, se consume una sola vez y vive en un `Map` en memoria solo para el MVP. En produccion o multiinstancia debe migrarse a Redis.

Scopes requeridos:

- `streaming`
- `user-read-private`
- `user-read-email`
- `user-read-playback-state`
- `user-modify-playback-state`
- `user-read-currently-playing`
- `playlist-read-private`

Cuando cambian los scopes, cada usuario debe volver a autorizar la aplicacion.

## Desarrollo

Backend:

```bash
pnpm --filter backend start:dev
```

Frontend:

```bash
pnpm --filter frontend dev
```

## Validacion automatica

```bash
pnpm peers check
pnpm --filter backend exec tsc --noEmit
pnpm --filter frontend exec tsc --noEmit
pnpm --filter backend build
pnpm --filter frontend lint
pnpm --filter frontend build
pnpm --filter backend test
pnpm --filter frontend test
```

## Prueba manual con dos usuarios Premium

1. Inicia PostgreSQL.
2. Inicia backend y frontend.
3. Abre el frontend con el usuario A e inicia sesion con Spotify.
4. Autoriza los scopes solicitados.
5. Entra al dashboard y activa el reproductor web.
6. Reproduce una pista con la cuenta A.
7. Crea una sala.
8. Abre otro navegador, perfil o ventana privada con el usuario B.
9. Inicia sesion con Spotify y activa el segundo reproductor.
10. Unete a la sala creada por A.
11. Activa "Seguir reproduccion de la sala" en B.
12. Desde A prueba reproducir, pausar, reanudar, cambiar pista y hacer seek.
13. Verifica que B aplique la pista, play/pause y posicion aproximada.
14. Desactiva seguimiento en B y confirma que puede dejar de seguir sin salir de la sala.
15. Prueba salida del host, transferencia de host, desconexion y eliminacion de sala vacia.
16. Confirma que `/auth/me` no devuelve tokens Spotify.

## Limitaciones

- Las rooms viven en memoria y se pierden al reiniciar el backend.
- Los codigos temporales de OAuth viven en memoria y requieren Redis para produccion o multiples instancias.
- La reproduccion real depende de restricciones de cuenta, navegador, dispositivo activo y disponibilidad del SDK oficial de Spotify.
