'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  getSpotifyApiError,
  getSpotifyToken,
  nextSpotifyTrack,
  pauseSpotifyPlayback,
  playSpotifyTrack,
  previousSpotifyTrack,
  seekSpotifyPlayback,
  transferSpotifyPlayback,
} from '@/lib/spotify-api';
import { ApiError } from '@/lib/api';
import {
  clampPositionMs,
  volumePercentToSdkVolume,
} from '@/lib/spotify-player-controls';
import { loadSpotifySdk } from '@/lib/spotify-sdk';
import { useAuthStore } from '@/store/authStore';

interface PlayerTrack {
  id: string;
  uri: string;
  name: string;
  artists: string[];
  albumName: string;
  imageUrl: string | null;
}

interface SpotifyPlayerState {
  player: Spotify.Player | null;
  deviceId: string | null;
  currentTrack: PlayerTrack | null;
  paused: boolean;
  position: number;
  duration: number;
  volume: number;
  isConnected: boolean;
  isReady: boolean;
  isActivating: boolean;
  error: string | null;
}

const initialState: SpotifyPlayerState = {
  player: null,
  deviceId: null,
  currentTrack: null,
  paused: true,
  position: 0,
  duration: 0,
  volume: 0.5,
  isConnected: false,
  isReady: false,
  isActivating: false,
  error: null,
};

function mapTrack(
  track: Spotify.Track,
): PlayerTrack {
  const image = track.album.images[0];

  return {
    id: track.id,
    uri: track.uri,
    name: track.name,
    artists: track.artists.map((artist) => artist.name),
    albumName: track.album.name,
    imageUrl: image?.url ?? null,
  };
}

export function useSpotifyPlayer() {
  const token = useAuthStore((state) => state.token);
  const [state, setState] =
    useState<SpotifyPlayerState>(initialState);

  const playerRef = useRef<Spotify.Player | null>(null);
  const isMountedRef = useRef(false);
  const activationRequestedRef = useRef(false);
  const animationFrameRef = useRef<number | null>(null);
  const basePositionRef = useRef(0);
  const baseTimestampRef = useRef(0);
  const pausedRef = useRef(true);
  const durationRef = useRef(0);
  const volumeTimerRef = useRef<number | null>(null);
  const playbackRateLimitUntilRef = useRef(0);

  const safeSetState = useCallback(
    (
      updater:
        | Partial<SpotifyPlayerState>
        | ((
            previous: SpotifyPlayerState,
          ) => SpotifyPlayerState),
    ) => {
      if (!isMountedRef.current) {
        return;
      }

      setState((previous) =>
        typeof updater === 'function'
          ? updater(previous)
          : { ...previous, ...updater },
      );
    },
    [],
  );

  useEffect(() => {
    isMountedRef.current = true;

    const updateInterpolatedPosition = (): void => {
      if (!pausedRef.current && durationRef.current > 0) {
        const elapsed = Date.now() - baseTimestampRef.current;
        const position = clampPositionMs(
          basePositionRef.current + elapsed,
          durationRef.current,
        );

        safeSetState({ position });
      }

      animationFrameRef.current =
        window.requestAnimationFrame(
          updateInterpolatedPosition,
        );
    };

    animationFrameRef.current =
      window.requestAnimationFrame(
        updateInterpolatedPosition,
      );

    return () => {
      isMountedRef.current = false;

      if (animationFrameRef.current !== null) {
        window.cancelAnimationFrame(
          animationFrameRef.current,
        );
        animationFrameRef.current = null;
      }

      if (volumeTimerRef.current !== null) {
        window.clearTimeout(volumeTimerRef.current);
        volumeTimerRef.current = null;
      }

      if (playerRef.current) {
        playerRef.current.disconnect();
        playerRef.current = null;
      }
    };
  }, [safeSetState]);

  const getAccessToken = useCallback(
    async (
      callback: (accessToken: string) => void,
    ): Promise<void> => {
      if (!token) {
        callback('');
        return;
      }

      try {
        const response = await getSpotifyToken(token);
        callback(response.accessToken);
      } catch (error) {
        safeSetState({
          error: getSpotifyApiError(error),
        });
        callback('');
      }
    },
    [safeSetState, token],
  );

  const connect = useCallback(async (): Promise<void> => {
    if (!token) {
      safeSetState({
        error: 'Debes iniciar sesion para activar Spotify.',
      });
      return;
    }

    if (playerRef.current) {
      return;
    }

    safeSetState({
      isActivating: true,
      error: null,
    });

    try {
      const SpotifySdk = await loadSpotifySdk();
      const player = new SpotifySdk.Player({
        name: 'Music Room Web Player',
        volume: initialState.volume,
        getOAuthToken: (callback) => {
          void getAccessToken(callback);
        },
      });

      const handleReady = ({
        device_id: deviceId,
      }: Spotify.WebPlaybackInstance): void => {
        safeSetState({
          player,
          deviceId,
          isConnected: true,
          isReady: true,
          isActivating: false,
          error: null,
        });

        void player
          .getVolume()
          .then((volume) => {
            safeSetState({
              volume: Math.min(1, Math.max(0, volume)),
            });
          })
          .catch((error: unknown) => {
            safeSetState({
              error: getSpotifyApiError(error),
            });
          });

        if (activationRequestedRef.current && token) {
          void transferSpotifyPlayback(
            token,
            deviceId,
            true,
          ).catch((error: unknown) => {
            safeSetState({
              error: getSpotifyApiError(error),
            });
          });
        }
      };

      const handleNotReady = ({
        device_id: deviceId,
      }: Spotify.WebPlaybackInstance): void => {
        safeSetState({
          deviceId,
          isConnected: false,
          isReady: false,
        });
      };

      const handleStateChanged = (
        playbackState: Spotify.PlaybackState | null,
      ): void => {
        if (!playbackState) {
          return;
        }

        const duration = playbackState.duration;
        const position = clampPositionMs(
          playbackState.position,
          duration,
        );

        basePositionRef.current = position;
        baseTimestampRef.current = Date.now();
        pausedRef.current = playbackState.paused;
        durationRef.current = duration;

        safeSetState({
          currentTrack: mapTrack(
            playbackState.track_window.current_track,
          ),
          paused: playbackState.paused,
          position,
          duration,
        });
      };

      const handleError = (
        error: Spotify.WebPlaybackError,
      ): void => {
        safeSetState({
          isActivating: false,
          error:
            error.message ||
            'Spotify no pudo inicializar el reproductor.',
        });
      };

      const handleAccountError = (
        error: Spotify.WebPlaybackError,
      ): void => {
        safeSetState({
          isActivating: false,
          error:
            error.message ||
            'Esta cuenta no puede usar el reproductor web de Spotify.',
        });
      };

      player.addListener('ready', handleReady);
      player.addListener('not_ready', handleNotReady);
      player.addListener(
        'player_state_changed',
        handleStateChanged,
      );
      player.addListener(
        'initialization_error',
        handleError,
      );
      player.addListener(
        'authentication_error',
        handleError,
      );
      player.addListener(
        'playback_error',
        handleError,
      );
      player.addListener(
        'account_error',
        handleAccountError,
      );

      playerRef.current = player;
      safeSetState({ player });

      const connected = await player.connect();

      if (!connected) {
        safeSetState({
          isActivating: false,
          error:
            'No fue posible conectar el reproductor de Spotify.',
        });
      }
    } catch (error) {
      playerRef.current = null;
      safeSetState({
        isActivating: false,
        error: getSpotifyApiError(error),
      });
    }
  }, [getAccessToken, safeSetState, token]);

  const disconnect = useCallback((): void => {
    if (playerRef.current) {
      playerRef.current.disconnect();
      playerRef.current = null;
    }

    activationRequestedRef.current = false;
    if (volumeTimerRef.current !== null) {
      window.clearTimeout(volumeTimerRef.current);
      volumeTimerRef.current = null;
    }
    basePositionRef.current = 0;
    baseTimestampRef.current = 0;
    pausedRef.current = true;
    durationRef.current = 0;
    safeSetState(initialState);
  }, [safeSetState]);

  const activateElement =
    useCallback(async (): Promise<void> => {
      await playerRef.current?.activateElement();
    }, []);

  const transferPlayback =
    useCallback(async (): Promise<void> => {
      if (!token || !state.deviceId) {
        safeSetState({
          error:
            'Activa el reproductor antes de transferir la reproduccion.',
        });
        return;
      }

      try {
        await transferSpotifyPlayback(
          token,
          state.deviceId,
          true,
        );
      } catch (error) {
        safeSetState({
          error: getSpotifyApiError(error),
        });
      }
    }, [safeSetState, state.deviceId, token]);

  const activatePlayer =
    useCallback(async (): Promise<void> => {
      activationRequestedRef.current = true;

      if (!playerRef.current) {
        await connect();
      }

      await activateElement();

      if (state.deviceId) {
        await transferPlayback();
      }
    }, [
      activateElement,
      connect,
      state.deviceId,
      transferPlayback,
    ]);

  const playTrack = useCallback(
    async (trackUri: string): Promise<void> => {
      if (!token) {
        return;
      }

      try {
        await playSpotifyTrack(token, {
          deviceId: state.deviceId ?? undefined,
          trackUri,
        });
      } catch (error) {
        safeSetState({
          error: getSpotifyApiError(error),
        });
      }
    },
    [safeSetState, state.deviceId, token],
  );

  const playTrackOnWebDevice = useCallback(
    async (
      trackUri: string,
      positionMs = 0,
    ): Promise<void> => {
      if (!token || !state.deviceId || !playerRef.current) {
        safeSetState({
          error:
            'Activa el reproductor web para escuchar la sala.',
        });
        return;
      }

      if (Date.now() < playbackRateLimitUntilRef.current) {
        safeSetState({
          error:
            'Spotify limito temporalmente las solicitudes. Intenta de nuevo en unos segundos.',
        });
        return;
      }

      try {
        await playerRef.current.activateElement();
        await playSpotifyTrack(token, {
          deviceId: state.deviceId,
          trackUri,
          positionMs,
        });

        basePositionRef.current = positionMs;
        baseTimestampRef.current = Date.now();
        pausedRef.current = false;
        safeSetState({
          error: null,
          paused: false,
          position: positionMs,
        });
      } catch (error) {
        if (error instanceof ApiError && error.status === 429) {
          playbackRateLimitUntilRef.current =
            Date.now() + (error.retryAfterMs ?? 30_000);
        }

        safeSetState({
          error: getSpotifyApiError(error),
        });
      }
    },
    [safeSetState, state.deviceId, token],
  );

  const pause = useCallback(async (): Promise<void> => {
    if (!token) {
      return;
    }

    await pauseSpotifyPlayback(
      token,
      state.deviceId ?? undefined,
    );
  }, [state.deviceId, token]);

  const resume = useCallback(async (): Promise<void> => {
    if (!token) {
      return;
    }

    await playSpotifyTrack(token, {
      deviceId: state.deviceId ?? undefined,
    });
  }, [state.deviceId, token]);

  const togglePlay =
    useCallback(async (): Promise<void> => {
      try {
        if (playerRef.current) {
          await playerRef.current.togglePlay();
          return;
        }

        if (state.paused) {
          await resume();
        } else {
          await pause();
        }
      } catch (error) {
        safeSetState({
          error: getSpotifyApiError(error),
        });
      }
    }, [pause, resume, safeSetState, state.paused]);

  const seek = useCallback(
    async (positionMs: number): Promise<void> => {
      if (!token) {
        return;
      }

      try {
        const targetPosition = clampPositionMs(
          positionMs,
          state.duration,
        );

        if (playerRef.current) {
          await playerRef.current.seek(targetPosition);
        } else {
          await seekSpotifyPlayback(
            token,
            targetPosition,
            state.deviceId ?? undefined,
          );
        }

        basePositionRef.current = targetPosition;
        baseTimestampRef.current = Date.now();
        safeSetState({ position: targetPosition });
      } catch (error) {
        safeSetState({
          error: getSpotifyApiError(error),
        });
      }
    },
    [safeSetState, state.deviceId, state.duration, token],
  );

  const setVolume = useCallback(
    async (volumePercent: number): Promise<void> => {
      const sdkVolume =
        volumePercentToSdkVolume(volumePercent);

      safeSetState({ volume: sdkVolume });

      if (volumeTimerRef.current !== null) {
        window.clearTimeout(volumeTimerRef.current);
      }

      volumeTimerRef.current = window.setTimeout(() => {
        void playerRef.current
          ?.setVolume(sdkVolume)
          .catch((error: unknown) => {
            safeSetState({
              error: getSpotifyApiError(error),
            });
          });
        volumeTimerRef.current = null;
      }, 120);
    },
    [safeSetState],
  );

  const previousTrack =
    useCallback(async (): Promise<void> => {
      if (!token) {
        return;
      }

      try {
        await previousSpotifyTrack(
          token,
          state.deviceId ?? undefined,
        );
      } catch (error) {
        safeSetState({
          error: getSpotifyApiError(error),
        });
      }
    }, [safeSetState, state.deviceId, token]);

  const nextTrack = useCallback(async (): Promise<void> => {
    if (!token) {
      return;
    }

    try {
      await nextSpotifyTrack(
        token,
        state.deviceId ?? undefined,
      );
    } catch (error) {
      safeSetState({
        error: getSpotifyApiError(error),
      });
    }
  }, [safeSetState, state.deviceId, token]);

  return {
    ...state,
    connect,
    disconnect,
    activateElement,
    activatePlayer,
    transferPlayback,
    playTrack,
    playTrackOnWebDevice,
    togglePlay,
    pause,
    resume,
    seek,
    setVolume,
    previousTrack,
    nextTrack,
  };
}

export type SpotifyPlayerController = ReturnType<
  typeof useSpotifyPlayer
>;
