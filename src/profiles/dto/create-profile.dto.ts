import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsPhoneNumber,
  IsString,
  IsUrl,
  ValidateIf,
} from 'class-validator';

export class CreateProfileDto {
  @ApiProperty({
    description: 'Profile picture URL',
    example: 'https://example.com/profile.jpg',
  })
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsUrl({}, { message: 'Please enter a valid URL' })
  profilePictureUrl?: string;

  @ApiProperty({
    description: 'First name of the user',
    example: 'John',
  })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiProperty({
    description: 'Last name of the user',
    example: 'Doe',
  })
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiProperty({
    description: 'Phone number of the user (in Thailand format)',
    example: '0812345678',
  })
  @Transform(({ value }): string | undefined =>
    value === '' ? undefined : value,
  )
  @IsOptional()
  @IsPhoneNumber('TH', { message: 'Please enter a valid Thai phone number' })
  phone?: string;

  @ApiProperty({
    description: 'LinkedIn URL of the user',
    example: 'https://www.linkedin.com/in/johndoe',
  })
  @Transform(({ value }): null | string => (value === '' ? null : value))
  @IsOptional()
  @IsUrl({}, { message: 'Please enter a valid LinkedIn URL' })
  linkedInUrl?: string | null;

  @ApiProperty({
    description: 'GitHub URL of the user',
    example: 'https://github.com/johndoe',
  })
  @Transform(({ value }): null | string => (value === '' ? null : value))
  @IsOptional()
  @IsUrl({}, { message: 'Please enter a valid GitHub URL' })
  githubUrl?: string | null;

  @ApiProperty({
    description: 'Summary of the user',
    example: 'I am a software developer with experience in React and Node.js',
  })
  @IsOptional()
  @IsString()
  summary?: string;
}
