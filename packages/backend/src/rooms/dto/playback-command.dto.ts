import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Min,
} from 'class-validator';

export class PlaybackCommandDto {
  @IsUUID()
  roomId!: string;

  @IsIn(['play', 'pause', 'seek', 'next', 'previous'])
  action!: 'play' | 'pause' | 'seek' | 'next' | 'previous';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  position?: number;
}
