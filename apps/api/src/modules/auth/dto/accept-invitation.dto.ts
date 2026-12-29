import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class AcceptInvitationDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(32)
  @MaxLength(256)
  token: string;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  fullName: string;

  // For an existing active account, this verifies the current password.
  // For a new or pending account without a password hash, it sets the initial password.
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password: string;
}
