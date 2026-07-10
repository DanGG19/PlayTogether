import {
  IsInt,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export class SkipVoteDto {
  @IsUUID()
  roomId!: string;

  @IsString()
  spotifyTrackId!: string;

  @IsInt()
  @Min(0)
  playbackVersion!: number;
}
