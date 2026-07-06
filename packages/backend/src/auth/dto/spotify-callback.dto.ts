import { IsNotEmpty, IsString } from 'class-validator';

export class SpotifyCallbackDto {
  @IsString()
  @IsNotEmpty()
  code!: string;
}
