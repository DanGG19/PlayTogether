import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

async function importSpotifyApiModule() {
  vi.resetModules();

  return import('../src/lib/spotify-api');
}

describe('spotify-api requests', () => {
  beforeEach(() => {
    vi.stubEnv(
      'NEXT_PUBLIC_API_URL',
      'https://api.example.test',
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('resuelve 204 sin intentar leer JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 204,
      }),
    );

    vi.stubGlobal('fetch', fetchMock);

    const { requestNoContent } =
      await importSpotifyApiModule();

    await expect(
      requestNoContent('jwt', '/spotify/player/play', {
        method: 'PUT',
      }),
    ).resolves.toBeUndefined();
  });

  it('lee JSON cuando la respuesta tiene contenido', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ accessToken: 'token' }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
        },
      }),
    );

    vi.stubGlobal('fetch', fetchMock);

    const { requestJson } =
      await importSpotifyApiModule();

    await expect(
      requestJson<{ accessToken: string }>(
        'jwt',
        '/spotify/token',
      ),
    ).resolves.toEqual({ accessToken: 'token' });
  });

  it('usa el mensaje de error JSON cuando existe', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ message: 'Mensaje seguro' }),
        {
          status: 403,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      ),
    );

    vi.stubGlobal('fetch', fetchMock);

    const { requestNoContent } =
      await importSpotifyApiModule();

    await expect(
      requestNoContent('jwt', '/spotify/player/volume', {
        method: 'PUT',
      }),
    ).rejects.toMatchObject({
      message: 'Mensaje seguro',
      status: 403,
    });
  });

  it('usa fallback seguro cuando el error no tiene body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 500,
      }),
    );

    vi.stubGlobal('fetch', fetchMock);

    const { requestNoContent } =
      await importSpotifyApiModule();

    await expect(
      requestNoContent('jwt', '/spotify/player/next', {
        method: 'POST',
      }),
    ).rejects.toMatchObject({
      message:
        'Spotify no pudo completar la solicitud (500).',
      status: 500,
    });
  });

  it('envia positionMs dentro de la solicitud play sin seek adicional', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 204,
      }),
    );

    vi.stubGlobal('fetch', fetchMock);

    const { playSpotifyTrack } =
      await importSpotifyApiModule();

    await playSpotifyTrack('jwt', {
      deviceId: 'web-device',
      trackUri: 'spotify:track:1234567890123456789012',
      positionMs: 12_000,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.test/spotify/player/play',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({
          deviceId: 'web-device',
          trackUri: 'spotify:track:1234567890123456789012',
          positionMs: 12_000,
        }),
      }),
    );
  });

  it('expone Retry-After para bloquear reintentos tras 429', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          message:
            'Spotify limito temporalmente las solicitudes.',
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': '7',
          },
        },
      ),
    );

    vi.stubGlobal('fetch', fetchMock);

    const { playSpotifyTrack } =
      await importSpotifyApiModule();

    await expect(
      playSpotifyTrack('jwt', {
        deviceId: 'web-device',
        trackUri: 'spotify:track:1234567890123456789012',
        positionMs: 0,
      }),
    ).rejects.toMatchObject({
      status: 429,
      retryAfterMs: 7000,
    });
  });
});
