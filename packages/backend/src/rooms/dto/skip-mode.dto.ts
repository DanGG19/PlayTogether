import {
  IsIn,
  IsUUID,
} from 'class-validator';

export class SkipModeDto {
  @IsUUID()
  roomId!: string;

  @IsIn(['vote', 'direct'])
  skipMode!: 'vote' | 'direct';
}
