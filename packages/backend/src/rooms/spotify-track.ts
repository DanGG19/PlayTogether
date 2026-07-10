import { BadRequestException } from '@nestjs/common';

export interface NormalizedSpotifyTrack {
  spotifyTrackId: string;
  uri: string;
}

const spotifyTrackIdPattern = /^[A-Za-z0-9]{22}$/;

const INVALID_SPOTIFY_TRACK_MESSAGE =
  'El enlace de Spotify no es valido.';

export function normalizeSpotifyTrackInput(
  input: string,
): NormalizedSpotifyTrack {
  const value = input.trim();

  if (!value) {
    throwInvalidSpotifyTrack();
  }

  /*
   * Acepta:
   * spotify:track:7mykoq6R3BArsSpNDjFQTm
   */
  const spotifyUriMatch =
    /^spotify:track:([A-Za-z0-9]{22})$/i.exec(value);

  if (spotifyUriMatch?.[1]) {
    return buildNormalizedTrack(spotifyUriMatch[1]);
  }

  /*
   * Acepta:
   * https://open.spotify.com/track/ID
   * https://open.spotify.com/track/ID?si=...
   * https://open.spotify.com/intl-es/track/ID
   * https://open.spotify.com/intl-en/track/ID
   */
  if (/^https?:\/\//i.test(value)) {
    return normalizeSpotifyTrackUrl(value);
  }

  /*
   * Acepta directamente el ID:
   * 7mykoq6R3BArsSpNDjFQTm
   */
  return buildNormalizedTrack(value);
}

function normalizeSpotifyTrackUrl(
  value: string,
): NormalizedSpotifyTrack {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();

    const isSpotifyHost =
      hostname === 'open.spotify.com' ||
      hostname === 'www.open.spotify.com';

    if (url.protocol !== 'https:' || !isSpotifyHost) {
      throwInvalidSpotifyTrack();
    }

    const pathSegments = url.pathname
      .split('/')
      .filter(Boolean);

    const trackSegmentIndex = pathSegments.findIndex(
      (segment) => segment.toLowerCase() === 'track',
    );

    if (trackSegmentIndex === -1) {
      throwInvalidSpotifyTrack();
    }

    const spotifyTrackId =
      pathSegments[trackSegmentIndex + 1] ?? '';

    return buildNormalizedTrack(spotifyTrackId);
  } catch (error: unknown) {
    if (error instanceof BadRequestException) {
      throw error;
    }

    throwInvalidSpotifyTrack();
  }
}

function buildNormalizedTrack(
  spotifyTrackId: string,
): NormalizedSpotifyTrack {
  const normalizedId = spotifyTrackId.trim();

  if (!spotifyTrackIdPattern.test(normalizedId)) {
    throwInvalidSpotifyTrack();
  }

  return {
    spotifyTrackId: normalizedId,
    uri: `spotify:track:${normalizedId}`,
  };
}

function throwInvalidSpotifyTrack(): never {
  throw new BadRequestException(
    INVALID_SPOTIFY_TRACK_MESSAGE,
  );
}