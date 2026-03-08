// find-all-jobs.dto.ts
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min, Max } from 'class-validator';

export class FindAllJobsDto {
  // ใส่ @ApiPropertyOptional() เพื่อให้ Swagger แสดงเป็นช่องกรอกข้อมูลใน UI
  @ApiPropertyOptional({
    description: 'คำค้นหาที่ต้องการ',
    example: 'developer',
  })
  @IsOptional()
  @IsString()
  query?: string;

  @ApiPropertyOptional({ description: 'หมายเลขหน้า', minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number) // 👈 สำคัญมาก: แปลง String จาก Query เป็น Number
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'จำนวนรายการต่อหน้า',
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number) // 👈 แปลง String เป็น Number เช่นกัน
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}
