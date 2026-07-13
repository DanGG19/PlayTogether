import {
  IsNotEmpty,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

const spotifyTrackUriPattern =
  /^spotify:track:[A-Za-z0-9]+$/;

export class PlayTrackDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  deviceId?: string;

  @IsOptional()
  @IsString()
  @Matches(spotifyTrackUriPattern, {
    message:
      'La URI debe tener formato spotify:track:<id>.',
  })
  trackUri?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  positionMs?: number;
}
