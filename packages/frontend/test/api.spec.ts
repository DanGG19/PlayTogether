import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

async function importApiModule() {
  vi.resetModules();

  return import('../src/lib/api');
}

describe('exchangeAuthCode', () => {
  beforeEach(() => {
    vi.stubEnv(
      'NEXT_PUBLIC_API_URL',
      'https://api.example.test',
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('envia el codigo temporal sin persistirlo', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ accessToken: 'music-room-jwt' }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      ),
    );
    const setItemMock = vi.fn();

    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('localStorage', {
      setItem: setItemMock,
    });

    const { exchangeAuthCode } = await importApiModule();

    const response = await exchangeAuthCode(
      'temporary-code',
    );

    expect(response.accessToken).toBe('music-room-jwt');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.test/auth/exchange',
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ code: 'temporary-code' }),
        cache: 'no-store',
      },
    );
    expect(setItemMock).not.toHaveBeenCalled();
  });

  it('falla claramente si NEXT_PUBLIC_API_URL no esta configurada', async () => {
    vi.unstubAllEnvs();
    delete process.env.NEXT_PUBLIC_API_URL;

    await expect(importApiModule()).rejects.toThrow(
      'NEXT_PUBLIC_API_URL debe estar configurada',
    );
  });
});
