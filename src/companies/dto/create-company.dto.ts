import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUrl } from 'class-validator';

export class CreateCompanyDto {
  @ApiProperty({
    description: 'ชื่อบริษัท',
    example: 'บริษัท เทคโนโลยี จำกัด',
  })
  @IsNotEmpty({ message: 'ชื่อบริษัทห้ามว่าง' })
  @IsString()
  name!: string;

  @ApiPropertyOptional({
    description: 'รายละเอียดเกี่ยวกับบริษัท',
    example: 'เราคือผู้นำด้านนวัตกรรม AI...',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'เว็บไซต์ของบริษัท',
    example: 'https://company.tech',
  })
  @IsOptional()
  @IsUrl({}, { message: 'กรุณาใส่ URL เว็บไซต์ที่ถูกต้อง' })
  website?: string;

  @ApiPropertyOptional({
    description: 'URL ของโลโก้บริษัท',
    example: 'https://storage.googleapis.com/bucket/logo.png',
  })
  @IsOptional()
  @IsUrl({}, { message: 'กรุณาใส่ URL โลโก้ที่ถูกต้อง' })
  logoUrl?: string;

  @ApiPropertyOptional({
    description: 'ประเภทอุตสาหกรรม',
    example: 'เทคโนโลยีสารสนเทศ',
  })
  @IsOptional()
  @IsString()
  industry?: string;
}
