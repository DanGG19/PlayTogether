import type { AuthUser } from '@/types/auth';

const rawApiUrl =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:3001';

export const API_URL = rawApiUrl.replace(/\/$/, '');

interface ApiErrorResponse {
  message?: string | string[];
  error?: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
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
    const fallback = `Error al obtener el usuario (${response.status}).`;

    let message = fallback;

    try {
      const body = (await response.json()) as ApiErrorResponse;
      message = getResponseMessage(body, fallback);
    } catch {
      // La respuesta no contenía JSON.
    }

    throw new ApiError(message, response.status);
  }

  return (await response.json()) as AuthUser;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return 'Ocurrió un error inesperado.';
}