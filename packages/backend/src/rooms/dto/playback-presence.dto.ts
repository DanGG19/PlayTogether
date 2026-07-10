import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsUUID,
  Min,
} from 'class-validator';

export class PlaybackPresenceDto {
  @IsUUID()
  roomId!: string;

  @IsBoolean()
  playerReady!: boolean;

  @IsBoolean()
  followingRoomPlayback!: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  synchronizedPlaybackVersion!: number | null;
}
