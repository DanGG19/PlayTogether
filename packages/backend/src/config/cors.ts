export const DEFAULT_CORS_ORIGIN =
  'http://localhost:3000';

export function parseCorsOrigins(
  value?: string,
): string[] {
  const origins = (
    value ?? DEFAULT_CORS_ORIGIN
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  return origins.length > 0
    ? origins
    : [DEFAULT_CORS_ORIGIN];
}
