import { IsUUID } from 'class-validator';

export class RoomActionDto {
  @IsUUID()
  roomId!: string;
}
