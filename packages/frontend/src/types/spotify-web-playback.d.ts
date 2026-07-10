export {};

declare global {
  interface Window {
    Spotify?: typeof Spotify;
    onSpotifyWebPlaybackSDKReady?: () => void;
  }

  namespace Spotify {
    interface WebPlaybackError {
      message: string;
    }

    interface WebPlaybackInstance {
      device_id: string;
    }

    interface Image {
      url: string;
      height?: number;
      width?: number;
    }

    interface Artist {
      name: string;
      uri: string;
    }

    interface Album {
      name: string;
      uri: string;
      images: Image[];
    }

    interface Track {
      id: string;
      uri: string;
      name: string;
      duration_ms: number;
      artists: Artist[];
      album: Album;
    }

    interface PlaybackState {
      context: {
        uri: string | null;
        metadata: Record<string, string>;
      };
      disallows: Record<string, boolean>;
      duration: number;
      paused: boolean;
      position: number;
      repeat_mode: number;
      shuffle: boolean;
      track_window: {
        current_track: Track;
        previous_tracks: Track[];
        next_tracks: Track[];
      };
    }

    interface PlayerOptions {
      name: string;
      getOAuthToken: (
        callback: (accessToken: string) => void,
      ) => void;
      volume?: number;
    }

    interface PlayerEventMap {
      ready: WebPlaybackInstance;
      not_ready: WebPlaybackInstance;
      player_state_changed: PlaybackState | null;
      initialization_error: WebPlaybackError;
      authentication_error: WebPlaybackError;
      account_error: WebPlaybackError;
      playback_error: WebPlaybackError;
    }

    class Player {
      constructor(options: PlayerOptions);

      addListener<K extends keyof PlayerEventMap>(
        event: K,
        callback: (payload: PlayerEventMap[K]) => void,
      ): boolean;

      removeListener<K extends keyof PlayerEventMap>(
        event: K,
        callback?: (payload: PlayerEventMap[K]) => void,
      ): boolean;

      connect(): Promise<boolean>;
      disconnect(): void;
      getCurrentState(): Promise<PlaybackState | null>;
      getVolume(): Promise<number>;
      setVolume(volume: number): Promise<void>;
      pause(): Promise<void>;
      resume(): Promise<void>;
      togglePlay(): Promise<void>;
      seek(positionMs: number): Promise<void>;
      previousTrack(): Promise<void>;
      nextTrack(): Promise<void>;
      activateElement(): Promise<void>;
    }
  }
}
