import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateExperienceDto {
  @ApiProperty({
    description: 'Job title',
    example: 'Software Engineer',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  jobTitle!: string;

  @ApiProperty({
    description: 'Company name',
    example: 'ABC Company',
    required: false,
  })
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  company?: string;

  @ApiProperty({
    description: 'Start date of the job (ISO 8601 format : YYYY-MM-DD)',
    example: '2020-01-01',
    required: false,
  })
  @IsDateString()
  @IsNotEmpty()
  @IsOptional()
  startDate?: string;

  @ApiProperty({
    description: 'End date of the job (ISO 8601 format : YYYY-MM-DD)',
    example: '2020-12-31',
    required: false,
  })
  @IsDateString()
  @IsNotEmpty()
  @IsOptional()
  endDate?: Date;

  @ApiProperty({
    description: 'Job description',
    example: 'Developed software applications',
    required: false,
  })
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  description?: string;
}
