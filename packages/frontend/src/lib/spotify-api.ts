import { API_URL, ApiError, getErrorMessage } from '@/lib/api';
import type {
  SpotifyDevicesResponse,
  SpotifyPlayback,
  SpotifyTokenResponse,
} from '@/types/spotify';

interface ApiErrorResponse {
  message?: string | string[];
  error?: string;
}

async function getErrorMessageFromResponse(
  response: Response,
  fallback: string,
): Promise<string> {
  const text = await response.text();

  if (!text.trim()) {
    return fallback;
  }

  try {
    const body = JSON.parse(text) as ApiErrorResponse;
    const responseMessage = body.message;

    return Array.isArray(responseMessage)
      ? responseMessage.join(', ')
      : responseMessage ?? body.error ?? fallback;
  } catch {
    return fallback;
  }
}

function getRetryAfterMs(response: Response): number | null {
  const retryAfter = response.headers.get('Retry-After');

  if (!retryAfter) {
    return null;
  }

  const seconds = Number(retryAfter);

  return Number.isFinite(seconds) && seconds > 0
    ? seconds * 1000
    : null;
}

async function request(
  token: string,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...init.headers,
    },
    cache: 'no-store',
  });
}

export async function requestJson<TResponse>(
  token: string,
  path: string,
  init: RequestInit = {},
): Promise<TResponse> {
  const response = await request(token, path, init);

  if (!response.ok) {
    const fallback = `Spotify no pudo completar la solicitud (${response.status}).`;
    throw new ApiError(
      await getErrorMessageFromResponse(response, fallback),
      response.status,
      getRetryAfterMs(response),
    );
  }

  const text = await response.text();

  if (!text.trim()) {
    throw new ApiError(
      'Spotify no devolvio una respuesta valida.',
      response.status,
    );
  }

  return JSON.parse(text) as TResponse;
}

export async function requestNoContent(
  token: string,
  path: string,
  init: RequestInit = {},
): Promise<void> {
  const response = await request(token, path, init);

  if (!response.ok) {
    const fallback = `Spotify no pudo completar la solicitud (${response.status}).`;
    throw new ApiError(
      await getErrorMessageFromResponse(response, fallback),
      response.status,
      getRetryAfterMs(response),
    );
  }
}

function deviceQuery(deviceId?: string): string {
  if (!deviceId) {
    return '';
  }

  return `?deviceId=${encodeURIComponent(deviceId)}`;
}

export function getSpotifyToken(
  token: string,
): Promise<SpotifyTokenResponse> {
  return requestJson<SpotifyTokenResponse>(
    token,
    '/spotify/token',
  );
}

export function getSpotifyDevices(
  token: string,
): Promise<SpotifyDevicesResponse> {
  return requestJson<SpotifyDevicesResponse>(
    token,
    '/spotify/player/devices',
  );
}

export function getSpotifyPlayback(
  token: string,
): Promise<SpotifyPlayback | null> {
  return requestJson<SpotifyPlayback | null>(
    token,
    '/spotify/player/state',
  );
}

export function transferSpotifyPlayback(
  token: string,
  deviceId: string,
  play: boolean,
): Promise<void> {
  return requestNoContent(
    token,
    '/spotify/player/transfer',
    {
      method: 'PUT',
      body: JSON.stringify({ deviceId, play }),
    },
  );
}

export function playSpotifyTrack(
  token: string,
  params: {
    deviceId?: string;
    trackUri?: string;
    positionMs?: number;
  },
): Promise<void> {
  return requestNoContent(token, '/spotify/player/play', {
    method: 'PUT',
    body: JSON.stringify(params),
  });
}

export function pauseSpotifyPlayback(
  token: string,
  deviceId?: string,
): Promise<void> {
  return requestNoContent(
    token,
    `/spotify/player/pause${deviceQuery(deviceId)}`,
    { method: 'PUT' },
  );
}

export function seekSpotifyPlayback(
  token: string,
  positionMs: number,
  deviceId?: string,
): Promise<void> {
  return requestNoContent(token, '/spotify/player/seek', {
    method: 'PUT',
    body: JSON.stringify({ positionMs, deviceId }),
  });
}

export function nextSpotifyTrack(
  token: string,
  deviceId?: string,
): Promise<void> {
  return requestNoContent(
    token,
    `/spotify/player/next${deviceQuery(deviceId)}`,
    { method: 'POST' },
  );
}

export function previousSpotifyTrack(
  token: string,
  deviceId?: string,
): Promise<void> {
  return requestNoContent(
    token,
    `/spotify/player/previous${deviceQuery(deviceId)}`,
    { method: 'POST' },
  );
}

export function getSpotifyApiError(error: unknown): string {
  return getErrorMessage(error);
}
