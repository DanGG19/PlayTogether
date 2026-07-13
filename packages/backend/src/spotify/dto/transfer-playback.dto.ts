import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class TransferPlaybackDto {
  @IsString()
  @IsNotEmpty()
  deviceId!: string;

  @IsOptional()
  @IsBoolean()
  play?: boolean;
}
