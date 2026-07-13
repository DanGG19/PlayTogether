import { RoomChatMessageEntity } from './room-chat-message.entity';
import { RoomEntity } from './room.entity';
import { RoomHistoryItemEntity } from './room-history-item.entity';
import { RoomMemberEntity } from './room-member.entity';
import { RoomPlaybackStateEntity } from './room-playback-state.entity';
import { RoomPlaylistItemEntity } from './room-playlist-item.entity';
import { RoomQueueItemEntity } from './room-queue-item.entity';

export { RoomChatMessageEntity } from './room-chat-message.entity';
export { RoomEntity } from './room.entity';
export { RoomHistoryItemEntity } from './room-history-item.entity';
export { RoomMemberEntity } from './room-member.entity';
export { RoomPlaybackStateEntity } from './room-playback-state.entity';
export { RoomPlaylistItemEntity } from './room-playlist-item.entity';
export { RoomQueueItemEntity } from './room-queue-item.entity';

export const ROOM_ENTITIES = [
  RoomEntity,
  RoomMemberEntity,
  RoomPlaybackStateEntity,
  RoomPlaylistItemEntity,
  RoomQueueItemEntity,
  RoomHistoryItemEntity,
  RoomChatMessageEntity,
];
