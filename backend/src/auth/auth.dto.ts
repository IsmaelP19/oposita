import {
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { Trim } from '../common/transforms.js';

export const MIN_PASSWORD_LENGTH = 10;
const MAX_PASSWORD_LENGTH = 200;

const LowercaseEmail = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );

export class LoginDto {
  @LowercaseEmail()
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @Length(1, MAX_PASSWORD_LENGTH)
  password: string;
}

export class RegisterDto {
  @LowercaseEmail()
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @Length(MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH)
  password: string;

  @Trim()
  @IsString()
  @Length(1, 80)
  displayName: string;
}

export class UpdateProfileDto {
  @IsOptional()
  @Trim()
  @IsString()
  @Length(1, 80)
  displayName?: string;

  @IsOptional()
  @IsUUID()
  activeOppositionId?: string;
}

export class ChangePasswordDto {
  @IsString()
  @Length(1, MAX_PASSWORD_LENGTH)
  currentPassword: string;

  @IsString()
  @Length(MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH)
  newPassword: string;
}
