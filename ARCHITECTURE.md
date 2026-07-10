# Arquitectura

## Vision general

Music Room es un monorepo pnpm con dos paquetes:

- `packages/backend`: NestJS 11, TypeORM, PostgreSQL para usuarios, JWT interno, Spotify OAuth, Spotify Web API y Socket.IO.
- `packages/frontend`: Next.js 16.2.9 App Router, Zustand, Spotify Web Playback SDK y Socket.IO Client.

Las salas ya tienen una primera fase de persistencia en PostgreSQL mediante TypeORM. Se persisten salas, membresias, playlist interna, cola, historial, chat y estado compartido de reproduccion. Votos, reacciones, presencia viva de reproduccion, sockets y locks temporales siguen en memoria.

## Autenticacion

El backend inicia OAuth con Spotify y recibe el callback en `/auth/spotify/callback`. El parametro `state` se valida contra una cookie HttpOnly temporal y se elimina despues del callback.

Tras intercambiar el codigo OAuth por tokens de Spotify, el backend obtiene el perfil, crea o actualiza el usuario local y emite un JWT interno de Music Room con payload `{ sub: user.id }`.

Para no poner el JWT en la URL, el backend genera un codigo temporal opaco de un solo uso y redirige al frontend a `/auth/callback?code=...`. El frontend intercambia ese codigo con `POST /auth/exchange`.

Los codigos temporales viven en memoria, expiran rapido y deben migrarse a Redis o almacenamiento compartido si se ejecutan multiples instancias.

## Usuarios

La entidad de usuario se persiste en PostgreSQL. Los datos publicos usados por salas incluyen:

- `id`
- `displayName`
- `country`
- `product`

Los tokens de Spotify y datos sensibles no se exponen en `/auth/me`, Socket.IO ni DTOs publicos. Los miembros de sala se representan de forma segura con:

```ts
{
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  role: 'host' | 'member';
  isConnected: boolean;
}
```

## SpotifyService

`SpotifyService` usa las credenciales protegidas del backend para:

- Renovar access tokens cuando sea necesario.
- Conservar refresh tokens sin enviarlos al frontend.
- Entregar un access token temporal al Web Playback SDK mediante endpoint protegido.
- Consultar metadata real de canciones.
- Controlar reproduccion Spotify del usuario autenticado con la Web API.
- Manejar errores de Spotify, incluyendo 401, 403, 404 y 429, sin exponer tokens.

Cuando Spotify responde 429, el frontend respeta `Retry-After` si esta disponible y evita reintentos automaticos en bucle.

## Web Playback SDK

El frontend carga el Spotify Web Playback SDK solo en navegador. Cada usuario crea su propio dispositivo Spotify Connect y reproduce con su propia cuenta Spotify Premium.

Music Room no transporta audio, no captura audio y no retransmite contenido. El backend y Socket.IO solo comparten estado, metadatos, comandos seguros y posiciones.

## Salas

Las salas usan el namespace Socket.IO `/rooms`. El cliente se conecta con:

```ts
auth: { token }
```

El backend deriva `userId` desde el JWT y no confia en `userId`, `hostId` o `senderId` enviados por el cliente.

Cada sala expone el mismo objeto publico `Room`. La parte durable se carga desde PostgreSQL al iniciar el backend y se guarda despues de las mutaciones principales. La parte viva sigue en memoria.

PostgreSQL persiste:

- `roomId` interno seguro.
- `roomCode` publico corto.
- `members` como membresias durables.
- `currentTrack`.
- `queue`.
- `playlist`.
- `history`.
- `isPlaying`.
- `position`.
- `lastUpdated`.
- `playbackVersion`.
- `activeTransitionId`.
- `controlMode`.
- `skipMode`.
- `chatMessages`.

Siguen en memoria:

- `memberProfiles` enriquecidos para payload publico.
- `connectedUserIds`.
- `playbackPresence`.
- `skipVote`.
- `reactionState`.
- `activeTransitionId`.
- locks y deduplicacion temporal.

## Estado compartido vs estado local

El estado compartido de sala es autoritativo para:

- `currentTrack`
- `queue`
- `playlist`
- `history`
- `isPlaying`
- `position`
- `lastUpdated`
- `playbackVersion`

El estado local de cada navegador incluye:

- Web Playback SDK listo o no.
- Si el usuario sigue la sala.
- Version de reproduccion sincronizada localmente.
- Track local actual.
- Deduplicacion de comandos remotos.
- Errores locales de sincronizacion.

El backend no asume que alguien escucha solo por estar conectado al namespace.

## playbackPresence

La presencia de reproduccion publica se separa de membresia y conexion:

```ts
{
  userId: string;
  playerReady: boolean;
  followingRoomPlayback: boolean;
  synchronizedPlaybackVersion: number | null;
}
```

No contiene `deviceId`, tokens ni credenciales.

## Miembros y conexion

- Ser miembro significa pertenecer a una sala mientras el backend siga encendido.
- Estar conectado significa tener al menos un socket activo dentro de la sala.
- Dos pestanias del mismo usuario no duplican miembros ni votos.
- Una desconexion inesperada actualiza presencia, pero no elimina membresia.
- Salir de la sala desconecta al usuario de la sala activa, pero no pausa Spotify automaticamente.

## Cola autoritativa

El backend mantiene el orden de la cola y la cancion activa. Agregar una cancion resuelve metadata real de Spotify y guarda un snapshot:

```ts
{
  id,
  spotifyTrackId,
  uri,
  name,
  artists,
  albumName,
  imageUrl,
  durationMs,
  addedByUserId,
  addedByDisplayName,
  addedAt
}
```

La cola personal de Spotify no es fuente de verdad.

## Normalizacion de tracks

El backend acepta:

- URL `https://open.spotify.com/track/...`
- URL localizada como `https://open.spotify.com/intl-es/track/...`
- URI `spotify:track:...`
- ID de cancion Spotify

Los query params como `?si=...` se ignoran. Si Spotify no devuelve metadata, no se crea una card falsa.

## currentTrack, playbackVersion y transitionId

`currentTrack` es la cancion autoritativa actual de la sala.

`playbackVersion` aumenta cuando cambia el estado autoritativo de reproduccion. Los comandos remotos incluyen `transitionId` para deduplicar en cada cliente.

El cliente registra transition IDs procesados antes de ejecutar operaciones asincronas sobre Spotify para evitar duplicados por rerenders, reconexiones o Strict Mode.

## Iniciar, unirse y sincronizar

Si la sala no tiene `currentTrack` y la cola contiene canciones, un usuario con permiso puede iniciar la cola. El backend consume la primera cancion, la establece como `currentTrack`, pone `position = 0`, `isPlaying = true`, incrementa `playbackVersion` y emite `playback:command` con `play_track`.

Si una sala ya reproduce y un usuario entra, la UI muestra “Unirme a la reproduccion”. Al pulsarlo, el frontend calcula:

```ts
estimatedPositionMs =
  room.position + (room.isPlaying ? Date.now() - room.lastUpdated : 0)
```

La posicion se limita entre `0` y `durationMs`. Esta accion solo sincroniza el reproductor local y no emite comandos compartidos.

## autoFollowRoomPlayback

`autoFollowRoomPlayback` es una preferencia local no sensible guardada en `localStorage`. Si esta activa y el Web Playback SDK esta listo, el cliente intenta unirse automaticamente una vez por `roomId:playbackVersion`.

Si el navegador o Spotify rechaza autoplay, no reintenta en bucle y deja disponible el boton manual.

## Prevencion del bucle play/pause

Reglas actuales:

- `playback:state` solo actualiza UI y estado local de sala.
- Solo `playback:command` ejecuta operaciones remotas en Spotify.
- `play_track` usa una sola operacion con `deviceId`, `trackUri` y `positionMs`.
- No se llama `resume` ni `seek` adicional despues de `play_track` si la posicion ya fue enviada.
- No se usa `nextTrack` ni `previousTrack` de la cola personal de Spotify para controles compartidos.
- Mientras se aplica un comando remoto, `player_state_changed` no emite comandos compartidos.
- Entrar a una sala sin `currentTrack` no pausa ni detiene la musica personal.

## Final de cancion

El host conectado coordina principalmente el fin de pista. Si el host no esta conectado, otro participante conectado puede coordinar. El backend siempre valida:

- `spotifyTrackId`.
- `playbackVersion`.
- que la transicion no haya sido procesada.

Eventos duplicados para la misma pista/version no consumen dos canciones.

## controlMode

`controlMode` puede ser:

- `everyone`: todos los miembros conectados pueden controlar reproduccion y cola.
- `host_only`: solo el host controla reproduccion y cola.

El backend valida permisos. La UI no es la unica barrera.

## skipMode y votacion

`skipMode` puede ser:

- `vote`: valor predeterminado.
- `direct`.

Solo el host puede cambiar `skipMode`.

En `vote`, pulsar siguiente registra o retira el voto del usuario. Cada usuario cuenta una vez por `spotifyTrackId + playbackVersion`, aunque tenga multiples sockets.

La mayoria es estricta:

```ts
requiredVotes = Math.floor(eligibleConnectedUsers / 2) + 1
```

Solo cuentan miembros conectados actuales. Al alcanzar mayoria, el backend bloquea esa votacion, ejecuta una sola transicion `next`, incrementa `playbackVersion`, limpia votos y emite el nuevo comando.

En `direct`, `next` respeta `controlMode`.

## Playlist interna

Cada sala tiene una playlist interna en memoria, independiente de la cola. Permite agregar canciones con metadata, enviar una cancion a cola, enviar todas a cola y quitar canciones. No crea playlists reales en Spotify.

## Historial y anterior

Cuando una cancion deja de ser activa, se guarda en `history` con limite razonable. `previous` pide al backend volver a la cancion anterior; no usa `previousTrack()` local de Spotify como fuente de verdad compartida.

## Chat

El chat vive en memoria por sala:

- Solo miembros conectados pueden enviar.
- Mensajes de texto plano.
- Maximo 500 caracteres.
- Trim de entrada.
- Se rechazan mensajes vacios.
- Rate limit minimo: un mensaje por segundo por usuario.
- Se conservan los ultimos 100 mensajes por sala.
- No se borra por desconexion.
- Se pierde al reiniciar backend o eliminar la sala.

No se envia email, tokens ni entidad `User` completa.

## Reacciones

Las reacciones se asocian a `spotifyTrackId + playbackVersion`, no solo al track, porque una cancion puede sonar varias veces.

Cada usuario puede tener una reaccion activa. Repetir la misma la retira; elegir otra la reemplaza. La lista permitida es controlada y no acepta emojis arbitrarios enviados por el cliente.

Lista actual de `AllowedReaction`:

```ts
'❤️' | '🔥' | '🏳️‍🌈' | '😂' | '😮' | '👎'
```

Las reacciones no cambian `playbackVersion`, no controlan Spotify y no alteran la cola.

## reaction:burst y overlay

`reaction:burst` es un evento efimero para animacion visual. No forma parte del estado permanente y no se restaura al reconectar.

Payload seguro:

```ts
{
  id: string;
  roomId: string;
  spotifyTrackId: string;
  playbackVersion: number;
  reaction: AllowedReaction;
  displayName: string;
  createdAt: string;
}
```

El frontend deduplica IDs procesados, limita los efectos visibles y renderiza un overlay de emojis flotantes con `pointer-events: none`. Si `prefers-reduced-motion` esta activo, usa una animacion reducida.

`showReactionEffects` es una preferencia local en `localStorage`; no afecta conteos ni a otros usuarios.

## Eventos Socket.IO actuales

Cliente a servidor:

- `create-room`: `{ name }`.
- `join-room`: `{ roomCode }`.
- `room:enter`: `{ roomId }`.
- `leave-room` / `room:leave`: `{ roomId }`.
- `room:abandon`: `{ roomId }`.
- `room:archive`: `{ roomId }`.
- `room:delete`: `{ roomId }`.
- `room:set-control-mode`: `{ roomId, controlMode }`.
- `room:set-skip-mode`: `{ roomId, skipMode }`.
- `queue:add` / `add-to-queue`: `{ roomId, trackInput }`.
- `remove-from-queue`: `{ roomId, index }`.
- `queue:clear`: `{ roomId }`.
- `playlist:add`: `{ roomId, trackInput }`.
- `playlist:remove`: `{ roomId, trackId }`.
- `playlist:add-to-queue`: `{ roomId, trackId }`.
- `playlist:add-all-to-queue`: `{ roomId }`.
- `playback:command`: `{ roomId, action, position? }`.
- `playback:presence`: `{ roomId, playerReady, followingRoomPlayback, synchronizedPlaybackVersion }`.
- `track:ended`: `{ roomId, spotifyTrackId, playbackVersion }`.
- `skip-vote:toggle`: `{ roomId, spotifyTrackId, playbackVersion }`.
- `chat:send`: `{ roomId, message }`.
- `reaction:set`: `{ roomId, spotifyTrackId, playbackVersion, reaction }`.

Servidor a cliente:

- `rooms-updated`: listado global en memoria.
- `rooms:list`: salas relacionadas con el usuario.
- `room-created`.
- `room-joined`.
- `room-updated`.
- `room-deleted`.
- `playback-state` y `playback:state`: estado compartido de sala.
- `playback:command`: comando seguro para aplicar localmente en Spotify.
- `playback:presence-updated`.
- `skip-vote:updated`.
- `chat:history`.
- `chat:message`.
- `reaction:updated`.
- `reaction:burst`.
- `exception`.

Los payloads no incluyen JWT, access tokens, refresh tokens, device IDs, emails ni headers Authorization.

## Datos en memoria

Persistidos en PostgreSQL:

- Salas.
- Miembros de sala.
- Cola.
- Playlist interna.
- Historial.
- Estado de reproduccion de sala.
- Chat.

Siguen solo en memoria:

- Presencia de sockets.
- Presencia de reproduccion.
- Votos de skip.
- Reacciones.
- Bursts efimeros.
- Codigos temporales OAuth.
- Rate limits.
- Locks temporales de transicion.

Al reiniciar el backend se conservan usuarios, salas, miembros, cola, playlist, historial, chat y estado compartido de reproduccion. Se pierde presencia viva, votos actuales, reacciones actuales, bursts efimeros y codigos temporales OAuth.

## Entidades TypeORM de salas

La primera fase agrega entidades para:

- `rooms`.
- `room_members`.
- `room_playlist_items`.
- `room_queue_items`.
- `room_history_items`.
- `room_chat_messages`.
- `room_playback_state`.

`RoomsPersistenceService` guarda snapshots durables de `Room` usando transacciones. `RoomStateMapper` reconstruye el shape publico actual para mantener compatibilidad con Socket.IO.

`synchronize` esta desactivado por defecto. Solo se activa si `TYPEORM_SYNCHRONIZE=true`, lo cual no debe usarse para esta persistencia salvo en pruebas locales controladas. La persistencia de salas requiere ejecutar manualmente la migracion inicial antes de arrancar el backend contra una base sin estas tablas.

Comandos manuales sugeridos:

```bash
pnpm install
pnpm --filter backend migration:run
pnpm --filter backend migration:revert
pnpm --filter backend migration:generate
```

## Limitaciones actuales

- No hay soporte real multiinstancia para salas en memoria.
- Votos, presencia, locks y reacciones se pierden al reiniciar.
- La prueba completa del Web Playback SDK requiere cuentas Spotify Premium reales.
- Spotify puede limitar solicitudes con 429; el cliente no debe reintentar agresivamente.
- No se sincronizan anuncios.

## Persistencia futura

Queda pendiente diseniar la siguiente etapa:

- Migracion explicita para las tablas de salas.
- Politica de soft delete vs delete fisico de salas.
- Soporte multiinstancia con Redis/adapter de Socket.IO.
- Persistencia o descarte permanente de reacciones.
- Si los votos de skip deben seguir siendo efimeros.
- Si votos y reacciones actuales se persistiran o no.
