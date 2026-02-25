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
    description: 'ID ของระดับการศึกษา (ถ้าไม่ระบุจะใช้ degreeLevel แทน)',
    example: 'uuid-degree-level-id',
  })
  @IsOptional()
  @IsString()
  degreeLevelId?: string;

  @ApiPropertyOptional({
    description: 'ชื่อระดับการศึกษา (จะสร้างใหม่ถ้ายังไม่มีในระบบ)',
    example: 'Bachelor Degree',
  })
  @IsOptional()
  @IsString()
  degreeLevel?: string;

  @ApiPropertyOptional({
    description: 'สาขาวิชาที่ต้องการ',
    example: 'Computer Engineering',
  })
  @IsOptional()
  @IsString()
  fieldOfStudy?: string;

  @ApiPropertyOptional({
    description: 'เป็นเงื่อนไขทางเลือกหรือไม่ (Optional)',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isOptional?: boolean;
}

export class CreateJobPostDto {
  @ApiProperty({
    description: 'ชื่อตำแหน่งงาน',
    example: 'Senior Software Engineer',
  })
  @IsNotEmpty({ message: 'ชื่อตำแหน่งงานห้ามว่าง' })
  @IsString()
  title!: string;

  @ApiProperty({
    description: 'รายละเอียดงาน',
    example: 'เรากำลังมองหานักพัฒนาซอฟต์แวร์ที่มีประสบการณ์...',
  })
  @IsNotEmpty({ message: 'รายละเอียดงานห้ามว่าง' })
  @IsString()
  description!: string;

  @ApiProperty({
    description: 'รูปแบบการทำงาน',
    enum: WorkplaceType,
    example: WorkplaceType.REMOTE,
  })
  @IsNotEmpty({ message: 'รูปแบบการทำงานห้ามว่าง' })
  @IsEnum(WorkplaceType)
  workplaceType!: WorkplaceType;

  @ApiPropertyOptional({
    description: 'เงินเดือนขั้นต่ำ',
    example: 50000,
  })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'เงินเดือนขั้นต่ำต้องมากกว่าหรือเท่ากับ 0' })
  salaryMin?: number;

  @ApiPropertyOptional({
    description: 'เงินเดือนสูงสุด',
    example: 100000,
  })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'เงินเดือนสูงสุดต้องมากกว่าหรือเท่ากับ 0' })
  salaryMax?: number;

  @ApiPropertyOptional({
    description: 'สกุลเงิน',
    example: 'THB',
  })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({
    description: 'สถานะการเปิดรับสมัคร',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'ID ของสถานที่ (ถ้าไม่ระบุจะใช้ location object แทน)',
    example: 'uuid-location-id',
  })
  @IsOptional()
  @IsString()
  locationId?: string;

  @ApiPropertyOptional({
    description: 'ข้อมูลสถานที่ (จะสร้างใหม่ถ้ายังไม่มี)',
    example: { city: 'Bangkok', province: 'Bangkok', country: 'Thailand' },
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => LocationDto)
  location?: LocationDto;

  @ApiPropertyOptional({
    description: 'ID ของประเภทการจ้างงาน (ถ้าไม่ระบุจะใช้ employmentType แทน)',
    example: 'uuid-employment-type-id',
  })
  @IsOptional()
  @IsString()
  employmentTypeId?: string;

  @ApiPropertyOptional({
    description: 'ชื่อประเภทการจ้างงาน (จะสร้างใหม่ถ้ายังไม่มี)',
    example: 'Full-time',
  })
  @IsOptional()
  @IsString()
  employmentType?: string;

  @ApiPropertyOptional({
    description: 'ID ของระดับประสบการณ์ (ถ้าไม่ระบุจะใช้ experienceLevel แทน)',
    example: 'uuid-experience-level-id',
  })
  @IsOptional()
  @IsString()
  experienceLevelId?: string;

  @ApiPropertyOptional({
    description: 'ชื่อระดับประสบการณ์ (จะสร้างใหม่ถ้ายังไม่มี)',
    example: 'Senior',
  })
  @IsOptional()
  @IsString()
  experienceLevel?: string;

  @ApiPropertyOptional({
    description: 'ชื่อหมวดหมู่งาน (จะสร้างใหม่ถ้ายังไม่มี)',
    example: 'Software Development',
  })
  @IsNotEmpty({ message: 'หมวดหมู่งานห้ามว่าง' })
  @IsString()
  category!: string;

  @ApiPropertyOptional({
    description:
      'Weight สำหรับทักษะ (เปอร์เซ็นต์, รวมกับ educationWeight และ experienceWeight ต้องเท่ากับ 100)',
    example: 40,
    default: 34,
  })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Weight ต้องมากกว่าหรือเท่ากับ 0' })
  skillWeight?: number;

  @ApiPropertyOptional({
    description:
      'Weight สำหรับการศึกษา (เปอร์เซ็นต์, รวมกับ skillWeight และ experienceWeight ต้องเท่ากับ 100)',
    example: 30,
    default: 33,
  })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Weight ต้องมากกว่าหรือเท่ากับ 0' })
  educationWeight?: number;

  @ApiPropertyOptional({
    description:
      'Weight สำหรับประสบการณ์ (เปอร์เซ็นต์, รวมกับ skillWeight และ educationWeight ต้องเท่ากับ 100)',
    example: 30,
    default: 33,
  })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Weight ต้องมากกว่าหรือเท่ากับ 0' })
  experienceWeight?: number;

  @ApiPropertyOptional({
    description: 'รายการ ID ของทักษะที่ต้องการ (ถ้าไม่ระบุจะใช้ skills แทน)',
    example: ['skill-id-1', 'skill-id-2'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skillIds?: string[];

  @ApiPropertyOptional({
    description: 'รายการชื่อทักษะที่ต้องการ (จะสร้างใหม่ถ้ายังไม่มี)',
    example: ['JavaScript', 'TypeScript', 'Node.js'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @ApiPropertyOptional({
    description: 'รายการเงื่อนไขด้านการศึกษาที่ต้องการ',
    type: [CreateJobEducationRequirementDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true }) // 👈 บังคับให้ตรวจสอบข้อมูลระดับลูก
  @Type(() => CreateJobEducationRequirementDto) // 👈 แปลง Type ให้ NestJS รู้จัก
  educationRequirements?: CreateJobEducationRequirementDto[];
}
