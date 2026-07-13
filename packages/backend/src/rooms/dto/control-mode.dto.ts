import {
  IsIn,
  IsUUID,
} from 'class-validator';

export class ControlModeDto {
  @IsUUID()
  roomId!: string;

  @IsIn(['host_only', 'everyone'])
  controlMode!: 'host_only' | 'everyone';
}
