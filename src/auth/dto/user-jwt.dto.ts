import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Exclude, Expose } from 'class-transformer';
import { IsEmail, IsNotEmpty } from 'class-validator';

@Exclude()
export class UserJwtDto {
  @Expose()
  @ApiProperty({
    description: 'รหัสประจำตัวผู้ใช้ (UUID)',
    example: 'a1b2c3d4-e5f6-7890-1234-56789abcdef0',
  })
  readonly sub: string;

  @Expose()
  @ApiProperty({
    description: 'อีเมลของผู้ใช้สำหรับเข้าสู่ระบบ',
    example: 'user@example.com',
  })
  @IsEmail({}, { message: 'กรุณาใส่อีเมลที่ถูกต้อง' })
  @IsNotEmpty({ message: 'อีเมลห้ามว่าง' })
  readonly email: string;

  @Expose()
  @ApiProperty({
    description: 'บทบาทของผู้ใช้งาน',
    example: 'APPLICANT',
    enum: UserRole,
  })
  readonly role: string;
}
