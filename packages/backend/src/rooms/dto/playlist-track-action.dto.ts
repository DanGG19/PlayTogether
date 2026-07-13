import {
  IsUUID,
} from 'class-validator';

export class PlaylistTrackActionDto {
  @IsUUID()
  roomId!: string;

  @IsUUID()
  trackId!: string;
}
