import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SeekPlaybackDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  deviceId?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  positionMs!: number;
}
