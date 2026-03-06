import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  ValidateIf,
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
  companyName?: string;

  @ApiProperty({
    description: 'Summary of the job',
    example: 'Developed software applications for clients',
    required: false,
  })
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  summary?: string;

  @ApiProperty({
    description: 'Array of job descriptions',
    example: [
      'Developed software applications for clients',
      'Managed team of developers',
    ],
    required: false,
  })
  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @IsOptional()
  descriptions?: string[];

  @ApiProperty({
    description: 'Start date of the job',
    example: '2020-01-01',
    required: false,
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsDateString()
  @IsOptional()
  startDate?: string;

  @ApiProperty({
    description: 'End date of the job',
    example: '2020-01-01',
    required: false,
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsDateString()
  @IsOptional()
  endDate?: string;
}
