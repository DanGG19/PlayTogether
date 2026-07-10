import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class VolumeDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  deviceId?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  volumePercent!: number;
}
