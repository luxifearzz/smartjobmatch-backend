// find-all-jobs.dto.ts
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Min,
  Max,
  IsEnum,
  IsNumber,
} from 'class-validator';
import { WorkplaceType } from '@prisma/client'; // 👈 นำเข้า Enum จาก Prisma

export class FindAllJobsDto {
  @ApiPropertyOptional({
    description: 'search query',
    example: 'developer',
  })
  @IsOptional()
  @IsString()
  query?: string;

  @ApiPropertyOptional({ description: 'location', example: 'Bangkok' })
  @IsOptional()
  @IsString()
  location?: string;

  // 1. ตัวแปรรูปแบบการทำงาน (Enum)
  @ApiPropertyOptional({
    description: 'Workplace type preference',
    enum: WorkplaceType,
    example: WorkplaceType.HYBRID,
  })
  @IsOptional()
  @IsEnum(WorkplaceType, {
    message:
      'workplaceType must be a valid enum value (ON_SITE, HYBRID, REMOTE)',
  })
  workplaceType?: WorkplaceType;

  // 2. ตัวแปรประเภทการจ้างงาน (String)
  @ApiPropertyOptional({
    description: 'Employment type name',
    example: 'Full-time',
  })
  @IsOptional()
  @IsString()
  employmentType?: string;

  // 3. ตัวแปรเงินเดือนขั้นต่ำ (Number)
  @ApiPropertyOptional({
    description: 'Minimum expected salary',
    example: 30000,
  })
  @IsOptional()
  @Type(() => Number) // 👈 แปลง String จาก Query เป็น Number
  @IsNumber()
  @Min(0)
  salaryMin?: number;

  // 4. ตัวแปรเงินเดือนสูงสุด (Number)
  @ApiPropertyOptional({
    description: 'Maximum expected salary',
    example: 80000,
  })
  @IsOptional()
  @Type(() => Number) // 👈 แปลง String จาก Query เป็น Number
  @IsNumber()
  @Min(0)
  salaryMax?: number;

  @ApiPropertyOptional({
    description: 'Category',
    example: 'Software Development',
  })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ description: 'page number', minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'items per page',
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}
