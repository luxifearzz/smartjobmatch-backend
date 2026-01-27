import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsPhoneNumber,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';

export class UpdateUserDto {
  @ApiPropertyOptional({
    description: 'ชื่อจริงของผู้ใช้',
    example: 'สมชาย',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @ApiPropertyOptional({
    description: 'นามสกุลของผู้ใช้',
    example: 'ใจดี',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;

  @ApiPropertyOptional({
    description: 'URL ของรูปโปรไฟล์',
    example: 'https://example.com/profile.jpg',
  })
  @IsOptional()
  @IsUrl({}, { message: 'กรุณาใส่ URL ที่ถูกต้อง' })
  profilePictureUrl?: string;

  @ApiPropertyOptional({
    description: 'เบอร์โทรศัพท์ (รูปแบบประเทศไทย)',
    example: '0812345678',
  })
  @IsOptional()
  @IsPhoneNumber('TH', {
    message: 'กรุณากรอกเบอร์โทรศัพท์ของประเทศไทยที่ถูกต้อง',
  })
  phone?: string;
}
