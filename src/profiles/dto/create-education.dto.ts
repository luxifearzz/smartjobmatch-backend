import { ApiProperty } from '@nestjs/swagger';
import { Month } from '@prisma/client';
import { Transform, TransformFnParams } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsNumberString,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';

export class CreateEducationDto {
  @ApiProperty({
    description: 'Institute name',
    example: 'ABC University',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  university!: string;

  @ApiProperty({
    description: 'Degree level code',
    example: 'BACHELOR',
    required: true,
    enum: ['BACHELOR', 'MASTER', 'DOCTORATE', 'PRIMARY', 'SECONDARY'],
  })
  @IsEnum(['BACHELOR', 'MASTER', 'DOCTORATE', 'PRIMARY', 'SECONDARY'])
  degreeLevelCode!: string;

  @ApiProperty({
    description: 'Field of study',
    example: 'Computer Science',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  fieldOfStudy!: string;

  @ApiProperty({
    description: 'Start month of study',
    enum: Month,
    required: false,
  })
  @Transform(({ value }: TransformFnParams): Month | null | undefined => {
    if (value === '') return null;
    return value;
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsEnum(Month)
  startMonth?: Month | null;

  @ApiProperty({
    description: 'Start year of study',
    example: 2020,
    required: false,
  })
  @Transform(({ value }: TransformFnParams): string | null | undefined => {
    if (value === '') return null;
    return value;
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsNumber()
  startYear?: string | null;

  @ApiProperty({
    description: 'Graduation month of study',
    enum: Month,
    required: false,
  })
  @Transform(({ value }: TransformFnParams): Month | null | undefined => {
    if (value === '') return null;
    return value;
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsEnum(Month)
  graduationMonth?: Month | null;

  @ApiProperty({
    description: 'Graduation year of study',
    example: 2022,
    required: false,
  })
  @Transform(({ value }: TransformFnParams): string | null | undefined => {
    if (value === '') return null;
    return value;
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsNumber()
  graduationYear?: string | null;

  @ApiProperty({
    description: 'Is currently study here',
    example: false,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  isCurrent?: boolean;

  @ApiProperty({
    description: 'Degree name',
    example: 'Bachelor of Science',
    required: false,
  })
  @IsOptional()
  @IsString()
  degreeName?: string;

  @ApiProperty({
    description: 'GPA',
    example: 3.5,
    required: false,
  })
  @Transform(({ value }: TransformFnParams): string | null | undefined => {
    if (value === '') return null;
    return String(value);
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsNumberString()
  gpa?: string;
}
