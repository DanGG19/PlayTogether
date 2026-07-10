export interface SpotifyTrackImage {
  url: string;
}

export interface SpotifyTrackArtist {
  name: string;
}

export interface SpotifyTrackAlbum {
  name: string;
  images: SpotifyTrackImage[];
}

export interface SpotifyTrack {
  id: string;
  uri: string;
  name: string;
  artists: SpotifyTrackArtist[];
  album: SpotifyTrackAlbum;
  duration_ms: number;
}
