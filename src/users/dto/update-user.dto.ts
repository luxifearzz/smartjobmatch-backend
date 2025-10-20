import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsPhoneNumber,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';

export class UpdateProfileDto {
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
    description: 'สรุปเกี่ยวกับโปรไฟล์ของผู้ใช้',
    example: 'Full-stack developer with 3 years of experience.',
  })
  @IsOptional()
  @IsString()
  summary?: string;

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

  @ApiPropertyOptional({
    description: 'URL ของไฟล์ Resume (เช่น Google Drive, Dropbox)',
    example: 'https://link-to-your-resume.com/resume.pdf',
  })
  @IsOptional()
  @IsUrl({}, { message: 'กรุณาใส่ URL ของ Resume ที่ถูกต้อง' })
  resumeUrl?: string;
}
