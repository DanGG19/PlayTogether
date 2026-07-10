# Proximos pasos

## Ultimos cambios realizados

- Se agrego una primera fase de persistencia PostgreSQL/TypeORM para salas.
- Se crearon entidades para `rooms`, `room_members`, `room_playlist_items`, `room_queue_items`, `room_history_items`, `room_chat_messages` y `room_playback_state`.
- Se agregaron `RoomsPersistenceService` y `RoomStateMapper`.
- El backend carga salas persistidas al iniciar y guarda snapshots durables despues de mutaciones principales.
- Se desactivo `synchronize` automatico por defecto; ahora solo se activa con `TYPEORM_SYNCHRONIZE=true`.
- Se agrego la migracion inicial `20260708190000-CreateRoomPersistenceTables.ts`.
- Se separo el estado compartido de la sala del estado local del reproductor.
- Se agrego `playbackPresence` para indicar si cada usuario tiene el reproductor listo, sigue la sala y que `playbackVersion` aplico.
- Se agrego “Unirme a la reproduccion” sin emitir comandos compartidos.
- Se agrego `autoFollowRoomPlayback` como preferencia local.
- Se agrego `skipMode` con votacion y modo directo.
- Se agrego chat por sala en memoria.
- Se agregaron reacciones por `spotifyTrackId + playbackVersion`.
- Se agrego `reaction:burst` para efectos visuales efimeros.
- Se agrego overlay de emojis flotantes con deduplicacion local.
- Se actualizaron pruebas de backend y frontend.

## Correccion de AllowedReaction

La lista actual de `AllowedReaction` incluye la bandera `🏳️‍🌈`, que usa selector de variacion y zero-width joiner (`️‍`). Documentar y conservar esa forma exacta evita que backend y frontend validen listas distintas.

Estado actual:

```ts
type AllowedReaction =
  | '❤️'
  | '🔥'
  | '🏳️‍🌈'
  | '😂'
  | '😮'
  | '👎';
```

No aceptar emojis arbitrarios del cliente. Si despues se cambia la lista, actualizar backend, frontend, pruebas y esta documentacion en el mismo cambio.

## Estado de validaciones

Ultima validacion registrada antes de la persistencia de salas:

- `pnpm --filter backend exec tsc --noEmit`: OK.
- `pnpm --filter frontend exec tsc --noEmit`: OK.
- `pnpm --filter backend test`: OK, 35 tests.
- `pnpm --filter frontend test`: OK, 38 tests.
- `pnpm --filter frontend lint`: OK.
- `pnpm --filter backend build`: OK.
- `pnpm --filter frontend build`: OK.

Despues de agregar la primera fase de persistencia no se ejecutaron validaciones por instruccion del usuario. Comandos sugeridos para ejecutar manualmente:

```bash
pnpm --filter backend exec tsc --noEmit
pnpm --filter frontend exec tsc --noEmit
pnpm --filter backend test
pnpm --filter frontend test
pnpm --filter frontend lint
pnpm --filter backend build
pnpm --filter frontend build
```

## Persistencia PostgreSQL de salas

Persistido:

- Salas.
- Membresias durables.
- Playlist interna.
- Cola.
- Historial.
- Chat.
- Estado compartido de reproduccion.
- `controlMode`, `skipMode` y `status`.

Sigue en memoria:

- Sockets activos.
- `connectedUserIds`.
- `playbackPresence` vivo.
- Votos actuales de skip.
- Reacciones actuales.
- `reaction:burst`.
- Efectos flotantes.
- Locks temporales y deduplicacion de transiciones.
- Rate limits.

`synchronize` esta desactivado por defecto. La persistencia requiere ejecutar manualmente la migracion inicial antes de arrancar el backend contra una base que todavia no tenga las tablas de salas. No arranques el backend contra una base sin migrar porque `RoomsPersistenceService` espera que esas tablas existan.

La migracion inicial agrega un indice parcial unico para `room_members(room_id, user_id)` cuando `left_at is null`.

Comandos sugeridos, sin ejecutar automaticamente:

```bash
pnpm install
pnpm --filter backend migration:run
pnpm --filter backend migration:revert
pnpm --filter backend migration:generate
```

## Pruebas manuales pendientes con dos cuentas Spotify Premium

Se necesita validar con dos cuentas Spotify Premium reales porque el Web Playback SDK depende de Spotify Connect, dispositivos activos, restricciones de cuenta y autoplay del navegador.

## Flujo ordenado de prueba

1. Crear sala.
2. Agregar varias canciones.
3. Iniciar cola.
4. Entrar con segunda cuenta.
5. Activar Web Playback SDK.
6. Unirse a la reproduccion.
7. Probar `autoFollowRoomPlayback`.
8. Probar pausa y reanudacion.
9. Probar votacion para saltar.
10. Probar modo directo.
11. Probar chat.
12. Probar reacciones.
13. Confirmar emojis flotantes en ambas pantallas.
14. Confirmar que los bursts no se repiten al reconectar.
15. Confirmar que no aparecen errores 429.
16. Confirmar que no hay bucles play/pause.

## Proxima etapa

- Ejecutar manualmente la migracion inicial de salas en el entorno local.
- Validar manualmente que las salas sobreviven reinicio del backend.
- Estabilizar el comportamiento mixto PostgreSQL + memoria.
- Validar manualmente Web Playback SDK con dos cuentas Spotify Premium.
- Ajustar solo bugs observados en esa validacion.
- Decidir si reacciones y votos seguiran efimeros o tendran persistencia.

## Decisiones pendientes para PostgreSQL

- Que informacion debe permanecer solamente en memoria.
- Si votos y reacciones actuales se persistiran o no.
- Politica de borrado fisico o soft delete de salas.
- Soporte multiinstancia.
