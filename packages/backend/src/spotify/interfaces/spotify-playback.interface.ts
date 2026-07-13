import { SpotifyDevice } from './spotify-device.interface';

export interface SpotifyArtist {
  name: string;
  uri: string;
}

export interface SpotifyAlbumImage {
  url: string;
  height: number | null;
  width: number | null;
}

export interface SpotifyAlbum {
  name: string;
  images: SpotifyAlbumImage[];
}

export interface SpotifyTrack {
  id: string;
  name: string;
  uri: string;
  duration_ms: number;
  artists: SpotifyArtist[];
  album: SpotifyAlbum;
}

export interface SpotifyPlayback {
  device: SpotifyDevice;
  repeat_state: string;
  shuffle_state: boolean;
  context: {
    type: string;
    href: string;
    uri: string;
  } | null;
  timestamp: number;
  progress_ms: number | null;
  is_playing: boolean;
  item: SpotifyTrack | null;
  currently_playing_type: string;
}
