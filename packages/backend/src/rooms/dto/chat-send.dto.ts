import {
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class ChatSendDto {
  @IsUUID()
  roomId!: string;

  @IsString()
  @MaxLength(500)
  message!: string;
}
