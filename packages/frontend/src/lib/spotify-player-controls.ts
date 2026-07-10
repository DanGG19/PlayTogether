export function clampPositionMs(
  positionMs: number,
  durationMs: number,
): number {
  const safePosition = Number.isFinite(positionMs)
    ? Math.round(positionMs)
    : 0;
  const safeDuration =
    Number.isFinite(durationMs) && durationMs > 0
      ? Math.round(durationMs)
      : Number.MAX_SAFE_INTEGER;

  return Math.max(0, Math.min(safePosition, safeDuration));
}

export function volumePercentToSdkVolume(
  volumePercent: number,
): number {
  if (!Number.isFinite(volumePercent)) {
    return 0;
  }

  return Math.min(1, Math.max(0, volumePercent / 100));
}
