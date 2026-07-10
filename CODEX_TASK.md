# Traspaso actual de Music Room

Este documento reemplaza prompts antiguos. Debe reflejar el estado real del codigo y no debe usarse para reimplementar funcionalidades ya existentes.

## Leer primero

Antes de trabajar en una nueva sesion:

1. `AGENTS.md`
2. `ARCHITECTURE.md`
3. `docs/NEXT_STEPS.md`
4. Codigo real de `packages/backend/src/rooms`
5. Codigo real de `packages/frontend/src/hooks/useRoom.ts`
6. Codigo real de `packages/frontend/src/hooks/useSpotifyPlayer.ts`
7. Codigo real de `packages/frontend/src/components/rooms/RoomsPanel.tsx`

## Implementado

- Monorepo pnpm.
- Login con Spotify.
- JWT interno de Music Room.
- Usuarios persistidos en PostgreSQL.
- `/auth/me` sin credenciales Spotify.
- Spotify Web Playback SDK en frontend.
- Reproductor individual.
- Namespace Socket.IO `/rooms`.
- Autenticacion Socket.IO con `auth: { token }`.
- Salas en memoria.
- Codigo publico corto de sala.
- Crear sala.
- Unirse por codigo o ID.
- Entrar, salir y abandonar sala.
- Miembros separados de sockets conectados.
- Nombres publicos de miembros.
- Cola autoritativa en backend.
- Metadata real de Spotify para cards.
- Normalizacion de URL, URL localizada `/intl-es/track/`, URI e ID.
- Playlist interna de sala en memoria.
- Historial y anterior.
- `currentTrack`, `playbackVersion` y `transitionId`.
- `playback:command` backend a cliente para aplicar comandos Spotify.
- Prevencion de bucle play/pause.
- Manejo de 429 con `Retry-After`.
- `controlMode`: `everyone` y `host_only`.
- `skipMode`: `vote` y `direct`.
- Votacion para saltar con mayoria estricta.
- Chat por sala en memoria.
- Reacciones por `spotifyTrackId + playbackVersion`.
- `reaction:burst` efimero.
- Overlay de emojis flotantes con deduplicacion.
- `autoFollowRoomPlayback` como preferencia local.
- `showReactionEffects` como preferencia local.
- `playbackPresence` para distinguir reproductor listo, siguiendo y sincronizado.
- “Unirme a la reproduccion” sin emitir comandos compartidos.

## No rehacer

- No rehacer OAuth.
- No rehacer el JWT interno.
- No rehacer el Web Playback SDK.
- No volver a hacer que el host sea fuente local de la cola.
- No volver a usar la cola personal de Spotify como fuente de verdad.
- No reemplazar `playback:command` por control desde `playback:state`.
- No mezclar conexion al namespace con “esta escuchando”.
- No mostrar UUID si existe `displayName`.
- No agregar mocks de metadata en codigo de ejecucion normal.

## Decisiones que deben respetarse

- Cada usuario reproduce en su propio Spotify Web Playback device.
- Music Room no captura ni retransmite audio.
- El backend es autoridad de cola, historial, playlist interna y estado compartido de sala.
- La sincronizacion local no debe emitir `playback:command`.
- `playback:state` solo actualiza UI.
- Solo `playback:command` aplica operaciones remotas de Spotify.
- Deduplicar comandos por `transitionId`.
- Deduplicar bursts por `id`.
- No confiar en `userId`, `hostId` o `senderId` enviados por el cliente.
- Validar permisos en backend, no solo en UI.
- No hardcodear URLs temporales.

## Sigue en memoria

- Salas.
- Miembros de sala.
- Sockets conectados.
- Presencia de reproduccion.
- Cola.
- Playlist interna.
- Historial.
- Estado de reproduccion.
- Votos.
- Chat.
- Reacciones.
- Bursts efimeros.

Todo lo anterior se pierde al reiniciar el backend.

## PostgreSQL

PostgreSQL solo debe seguir usandose para usuarios y auth existentes.

No tocar todavia:

- Entidades TypeORM de salas.
- Migraciones de salas.
- Tablas nuevas.
- Repositorios TypeORM para salas.
- `DATABASE_URL`.
- Configuracion de conexion.

Las entidades y migraciones de salas se diseniaran despues con el usuario.

## Pruebas manuales pendientes

La validacion automatica cubre reglas de servicio, gateway y helpers. Falta validar con dos cuentas Spotify Premium:

- Activacion real del Web Playback SDK en dos navegadores o perfiles.
- Inicio de cola y carga de URI exacta en ambos devices.
- “Unirme a la reproduccion”.
- `autoFollowRoomPlayback`.
- Pausa y reanudacion compartidas.
- Votacion de skip.
- Modo directo.
- Chat.
- Reacciones y bursts flotantes.
- Reconexiones.
- Ausencia de bucles play/pause.
- Ausencia de 429 durante uso normal.

## Problemas conocidos pendientes

- No hay persistencia duradera de salas.
- No hay soporte multiinstancia para salas en memoria.
- Chat, votos y reacciones no sobreviven reinicio.
- Se debe validar mas comportamiento real del Web Playback SDK con cuentas Premium.
- Falta decidir modelo persistente de salas, playlist, cola, historial, chat, votos y reacciones.

## Validacion recomendada

```bash
pnpm --filter backend exec tsc --noEmit
pnpm --filter frontend exec tsc --noEmit
pnpm --filter backend test
pnpm --filter frontend test
pnpm --filter frontend lint
pnpm --filter backend build
pnpm --filter frontend build
```
