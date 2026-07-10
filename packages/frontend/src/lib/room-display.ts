export function formatTrackDuration(
  durationMs: number,
): string {
  const totalSeconds = Math.floor(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function getTrackArtworkLabel(
  imageUrl: string | null,
): string {
  return imageUrl ? 'Portada del album' : 'Sin portada';
}

export function getQueuePositionLabel(
  index: number,
): string {
  return index === 0 ? 'Siguiente' : `#${index + 1}`;
}
