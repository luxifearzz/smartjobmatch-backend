import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsEnum,
  IsArray,
  Min,
} from 'class-validator';
import { WorkplaceType } from '@prisma/client';

import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';

class LocationDto {
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() province?: string;
  @IsNotEmpty() @IsString() country!: string;
}

export class CreateJobEducationRequirementDto {
  @ApiPropertyOptional({
    description:
      'ID of the degree level (if not specified, will use degreeLevel)',
    example: 'uuid-degree-level-id',
  })
  @IsOptional()
  @IsString()
  degreeLevelId?: string;

  @ApiPropertyOptional({
    description:
      'Name of the degree level (if not specified, will create a new one)',
    example: 'Bachelor Degree',
  })
  @IsOptional()
  @IsString()
  degreeLevel?: string;

  @ApiPropertyOptional({
    description: 'Field of study',
    example: 'Computer Engineering',
  })
  @IsOptional()
  @IsString()
  fieldOfStudy?: string;

  @ApiPropertyOptional({
    description: 'Whether it is an optional requirement (Optional)',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isOptional?: boolean;
}

export class CreateJobPostDto {
  @ApiProperty({
    description: 'Job title',
    example: 'Senior Software Engineer',
  })
  @IsNotEmpty({ message: 'Job title is required' })
  @IsString()
  title!: string;

  @ApiProperty({
    description: 'Job description',
    example:
      'We are looking for a senior software engineer with experience in Node.js and TypeScript...',
  })
  @IsNotEmpty({ message: 'Job description is required' })
  @IsString()
  description!: string;

  @ApiProperty({
    description: 'Workplace type',
    enum: WorkplaceType,
    example: WorkplaceType.REMOTE,
  })
  @IsNotEmpty({ message: 'Workplace type is required' })
  @IsEnum(WorkplaceType)
  workplaceType!: WorkplaceType;

  @ApiPropertyOptional({
    description: 'Minimum salary',
    example: 50000,
  })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Minimum salary must be greater than or equal to 0' })
  salaryMin?: number;

  @ApiPropertyOptional({
    description: 'Maximum salary',
    example: 100000,
  })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Maximum salary must be greater than or equal to 0' })
  salaryMax?: number;

  @ApiPropertyOptional({
    description: 'Currency',
    example: 'THB',
  })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({
    description: 'Whether the job is active',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    description:
      'Location ID (if not specified, will use location object instead)',
    example: 'uuid-location-id',
  })
  @IsOptional()
  @IsString()
  locationId?: string;

  @ApiPropertyOptional({
    description:
      'Location object (will create a new location if not specified)',
    example: { city: 'Bangkok', province: 'Bangkok', country: 'Thailand' },
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => LocationDto)
  location?: LocationDto;

  @ApiPropertyOptional({
    description:
      'Employment type ID (if not specified, will use employmentType instead)',
    example: 'uuid-employment-type-id',
  })
  @IsOptional()
  @IsString()
  employmentTypeId?: string;

  @ApiPropertyOptional({
    description:
      'Employment type (will create a new employment type if not specified)',
    example: 'Full-time',
  })
  @IsOptional()
  @IsString()
  employmentType?: string;

  @ApiPropertyOptional({
    description:
      'Experience level ID (if not specified, will use experienceLevel instead)',
    example: 'uuid-experience-level-id',
  })
  @IsOptional()
  @IsString()
  experienceLevelId?: string;

  @ApiPropertyOptional({
    description:
      'Experience level (will create a new experience level if not specified)',
    example: 'Senior',
  })
  @IsOptional()
  @IsString()
  experienceLevel?: string;

  @ApiPropertyOptional({
    description: 'Job category',
    example: 'Software Development',
  })
  @IsNotEmpty({ message: 'Job category is required' })
  @IsString()
  category!: string;

  @ApiPropertyOptional({
    description:
      'Weight for skills (percentage, will be combined with educationWeight and experienceWeight)',
    example: 40,
    default: 34,
  })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Weight must be greater than or equal to 0' })
  skillWeight?: number;

  @ApiPropertyOptional({
    description:
      'Weight for education (percentage, will be combined with skillWeight and experienceWeight)',
    example: 30,
    default: 33,
  })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Weight must be greater than or equal to 0' })
  educationWeight?: number;

  @ApiPropertyOptional({
    description:
      'Weight for experience (percentage, will be combined with skillWeight and educationWeight)',
    example: 30,
    default: 33,
  })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Weight must be greater than or equal to 0' })
  experienceWeight?: number;

  @ApiPropertyOptional({
    description:
      'List of skill IDs (if not specified, will use skills instead)',
    example: ['skill-id-1', 'skill-id-2'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skillIds?: string[];

  @ApiPropertyOptional({
    description:
      'List of skill names (will create a new skill if not specified)',
    example: ['JavaScript', 'TypeScript', 'Node.js'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @ApiPropertyOptional({
    description: 'List of education requirements',
    type: [CreateJobEducationRequirementDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true }) // 👈 บังคับให้ตรวจสอบข้อมูลระดับลูก
  @Type(() => CreateJobEducationRequirementDto) // 👈 แปลง Type ให้ NestJS รู้จัก
  educationRequirements?: CreateJobEducationRequirementDto[];
}
