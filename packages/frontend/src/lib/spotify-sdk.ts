'use client';

const sdkUrl = 'https://sdk.scdn.co/spotify-player.js';

let sdkPromise: Promise<typeof Spotify> | null = null;

export function loadSpotifySdk(): Promise<typeof Spotify> {
  if (typeof window === 'undefined') {
    return Promise.reject(
      new Error(
        'El SDK de Spotify solo puede cargarse en el navegador.',
      ),
    );
  }

  if (window.Spotify) {
    return Promise.resolve(window.Spotify);
  }

  if (sdkPromise) {
    return sdkPromise;
  }

  sdkPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector(
      `script[src="${sdkUrl}"]`,
    );

    window.onSpotifyWebPlaybackSDKReady = () => {
      if (window.Spotify) {
        resolve(window.Spotify);
        return;
      }

      reject(
        new Error(
          'Spotify cargo el SDK, pero no expuso el reproductor.',
        ),
      );
    };

    if (existingScript) {
      return;
    }

    const script = document.createElement('script');
    script.src = sdkUrl;
    script.async = true;
    script.onerror = () => {
      sdkPromise = null;
      reject(
        new Error(
          'No fue posible cargar el SDK oficial de Spotify.',
        ),
      );
    };

    document.body.appendChild(script);
  });

  return sdkPromise;
}
