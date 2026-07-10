import {
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class PlaylistTrackDto {
  @IsUUID()
  roomId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  trackInput!: string;
}
