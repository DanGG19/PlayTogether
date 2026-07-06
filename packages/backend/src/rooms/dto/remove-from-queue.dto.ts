import { Type } from 'class-transformer';
import {
  IsInt,
  IsUUID,
  Min,
} from 'class-validator';

export class RemoveFromQueueDto {
  @IsUUID()
  roomId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  index!: number;
}