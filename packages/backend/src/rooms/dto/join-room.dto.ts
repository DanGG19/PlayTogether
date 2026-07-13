import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsString,
  Length,
  Matches,
} from 'class-validator';

export class JoinRoomDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value.trim().toUpperCase()
      : value,
  )
  @IsString({ message: 'Codigo invalido.' })
  @IsNotEmpty({ message: 'Codigo invalido.' })
  @Length(6, 36, { message: 'Codigo invalido.' })
  @Matches(/^[A-Z0-9-]+$/, {
    message: 'Codigo invalido.',
  })
  roomCode!: string;
}
