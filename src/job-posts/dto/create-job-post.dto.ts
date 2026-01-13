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

export class CreateJobPostDto {
  @ApiProperty({
    description: 'ชื่อตำแหน่งงาน',
    example: 'Senior Software Engineer',
  })
  @IsNotEmpty({ message: 'ชื่อตำแหน่งงานห้ามว่าง' })
  @IsString()
  title: string;

  @ApiProperty({
    description: 'รายละเอียดงาน',
    example: 'เรากำลังมองหานักพัฒนาซอฟต์แวร์ที่มีประสบการณ์...',
  })
  @IsNotEmpty({ message: 'รายละเอียดงานห้ามว่าง' })
  @IsString()
  description: string;

  @ApiProperty({
    description: 'รูปแบบการทำงาน',
    enum: WorkplaceType,
    example: WorkplaceType.REMOTE,
  })
  @IsNotEmpty({ message: 'รูปแบบการทำงานห้ามว่าง' })
  @IsEnum(WorkplaceType)
  workplaceType: WorkplaceType;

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
    description: 'ID ของสถานที่',
    example: 'uuid-location-id',
  })
  @IsOptional()
  @IsString()
  locationId?: string;

  @ApiPropertyOptional({
    description: 'ID ของประเภทการจ้างงาน',
    example: 'uuid-employment-type-id',
  })
  @IsOptional()
  @IsString()
  employmentTypeId?: string;

  @ApiPropertyOptional({
    description: 'ID ของระดับประสบการณ์',
    example: 'uuid-experience-level-id',
  })
  @IsOptional()
  @IsString()
  experienceLevelId?: string;

  @ApiPropertyOptional({
    description: 'ID ของหมวดหมู่งาน',
    example: 'uuid-category-id',
  })
  @IsOptional()
  @IsString()
  categoryId?: string;

  @ApiPropertyOptional({
    description: 'Weight สำหรับทักษะ (ใช้ในการคำนวณคะแนน)',
    example: 1,
    default: 1,
  })
  @IsOptional()
  @IsNumber()
  @Min(1, { message: 'Weight ต้องมากกว่าหรือเท่ากับ 1' })
  skillWeight?: number;

  @ApiPropertyOptional({
    description: 'Weight สำหรับการศึกษา (ใช้ในการคำนวณคะแนน)',
    example: 1,
    default: 1,
  })
  @IsOptional()
  @IsNumber()
  @Min(1, { message: 'Weight ต้องมากกว่าหรือเท่ากับ 1' })
  educationWeight?: number;

  @ApiPropertyOptional({
    description: 'Weight สำหรับประสบการณ์ (ใช้ในการคำนวณคะแนน)',
    example: 1,
    default: 1,
  })
  @IsOptional()
  @IsNumber()
  @Min(1, { message: 'Weight ต้องมากกว่าหรือเท่ากับ 1' })
  experienceWeight?: number;

  @ApiPropertyOptional({
    description: 'รายการ ID ของทักษะที่ต้องการ',
    example: ['skill-id-1', 'skill-id-2'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skillIds?: string[];
}
