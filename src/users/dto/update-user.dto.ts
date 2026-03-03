import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsPhoneNumber,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';

export class UpdateUserDto {
  @ApiPropertyOptional({
    description: 'First name of the user',
    example: 'Somchai',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @ApiPropertyOptional({
    description: 'Last name of the user',
    example: 'Jaidi',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;

  @ApiPropertyOptional({
    description: 'URL of the profile picture',
    example: 'https://example.com/profile.jpg',
  })
  @IsOptional()
  @IsUrl({}, { message: 'Please enter a valid URL' })
  profilePictureUrl?: string;

  @ApiPropertyOptional({
    description: 'Phone number of the user (in Thailand format)',
    example: '0812345678',
  })
  @IsOptional()
  @IsPhoneNumber('TH', {
    message: 'Please enter a valid Thailand phone number',
  })
  phone?: string;
}
