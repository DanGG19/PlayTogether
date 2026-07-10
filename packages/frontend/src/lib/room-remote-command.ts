import type { RemotePlaybackCommand } from '@/types/room';

export function shouldApplyRemotePlaybackCommand(
  command: RemotePlaybackCommand | null,
  currentRoomId: string | null,
  processedTransitionIds: ReadonlySet<string>,
): command is RemotePlaybackCommand {
  return Boolean(
    command &&
      currentRoomId &&
      command.roomId === currentRoomId &&
      !processedTransitionIds.has(command.transitionId),
  );
}
