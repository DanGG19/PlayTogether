import type { AuthUser } from '@/types/auth';

function getRequiredPublicUrl(
  envName: string,
  value: string | undefined,
): string {
  if (!value?.trim()) {
    throw new Error(
      `${envName} debe estar configurada para ejecutar Music Room.`,
    );
  }

  return value.trim().replace(/\/$/, '');
}

export const API_URL = getRequiredPublicUrl(
  'NEXT_PUBLIC_API_URL',
  process.env.NEXT_PUBLIC_API_URL,
);

interface ApiErrorResponse {
  message?: string | string[];
  error?: string;
}

interface ExchangeAuthCodeResponse {
  accessToken: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly retryAfterMs: number | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function getResponseMessage(
  responseBody: ApiErrorResponse,
  fallback: string,
): string {
  if (Array.isArray(responseBody.message)) {
    return responseBody.message.join(', ');
  }

  return responseBody.message ?? responseBody.error ?? fallback;
}

async function parseApiError(
  response: Response,
  fallback: string,
): Promise<ApiError> {
  let message = fallback;

  try {
    const body = (await response.json()) as ApiErrorResponse;
    message = getResponseMessage(body, fallback);
  } catch {
    // La respuesta no contenia JSON.
  }

  return new ApiError(message, response.status);
}

export async function getCurrentUser(
  token: string,
): Promise<AuthUser> {
  const response = await fetch(`${API_URL}/auth/me`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw await parseApiError(
      response,
      `Error al obtener el usuario (${response.status}).`,
    );
  }

  return (await response.json()) as AuthUser;
}

export async function exchangeAuthCode(
  code: string,
): Promise<ExchangeAuthCodeResponse> {
  const response = await fetch(`${API_URL}/auth/exchange`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ code }),
    cache: 'no-store',
  });

  if (!response.ok) {
    throw await parseApiError(
      response,
      `Error al completar la autenticacion (${response.status}).`,
    );
  }

  return (await response.json()) as ExchangeAuthCodeResponse;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return 'Ocurrio un error inesperado.';
}
