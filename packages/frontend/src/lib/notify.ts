import { toast } from 'sonner';

/**
 * Central place for every toast used across the app.
 * Keeps copy and styling consistent and avoids scattering
 * `toast.success(...)` / `toast.error(...)` calls everywhere.
 */
export const notify = {
  roomCreated: (roomName: string) =>
    toast.success('Sala creada correctamente', {
      description: roomName,
    }),

  roomJoined: (roomName: string) =>
    toast.success('Te uniste a la sala', {
      description: roomName,
    }),

  roomLeft: () => toast('Saliste de la sala'),

  roomArchived: () => toast('Sala archivada'),

  trackQueued: () => toast.success('Cancion agregada a la cola'),

  trackAddedToPlaylist: () =>
    toast.success('Cancion agregada a la playlist'),

  trackError: (message?: string) =>
    toast.error(message ?? 'No se pudo agregar la cancion', {
      description: message
        ? undefined
        : 'Revisa el enlace o URI de Spotify.',
    }),

  invalidSpotifyUrl: () =>
    toast.error('Ese enlace de Spotify no es valido'),

  socketConnected: () => toast.success('Conectado a las salas'),

  socketReconnected: () =>
    toast.success('Reconexion exitosa'),

  socketDisconnected: () =>
    toast.error('Se perdio la conexion con las salas'),

  authError: (message?: string) =>
    toast.error(message ?? 'Error de autenticacion'),

  playerError: (message?: string) =>
    toast.error(message ?? 'Error del reproductor de Spotify'),

  deviceUnavailable: () =>
    toast.error('El dispositivo de Spotify no esta disponible'),

  controlModeChanged: (mode: 'everyone' | 'host_only') =>
    toast(
      mode === 'everyone'
        ? 'Ahora todos pueden controlar la sala'
        : 'Ahora solo el host controla la sala',
    ),

  skipModeChanged: (mode: 'vote' | 'direct') =>
    toast(
      mode === 'vote'
        ? 'El salto de canciones ahora es por votacion'
        : 'El salto de canciones ahora es directo',
    ),

  skipVoteStarted: () =>
    toast('Votacion para saltar la cancion iniciada'),

  skipVoteCompleted: () =>
    toast.success('La sala voto para saltar la cancion'),

  chatRateLimited: (message?: string) =>
    toast.error(
      message ?? 'Estas enviando mensajes muy rapido',
    ),

  genericError: (message: string) => toast.error(message),
};
