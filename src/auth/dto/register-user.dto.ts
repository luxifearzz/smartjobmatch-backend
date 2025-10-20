import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { IsEmail, IsIn, IsNotEmpty, MinLength } from 'class-validator';

const registerableRoles = [UserRole.APPLICANT, UserRole.EMPLOYER];

export class RegisterUserDto {
  @ApiProperty({
    description: 'อีเมลของผู้ใช้งาน',
    example: 'user@example.com',
  })
  @IsEmail({}, { message: 'กรุณาใส่อีเมลที่ถูกต้อง' })
  @IsNotEmpty({ message: 'อีเมลห้ามว่าง' })
  email: string;

  @ApiProperty({
    description: 'รหัสผ่านสำหรับเข้าสู่ระบบ (อย่างน้อย 8 ตัวอักษร)',
    example: 'password123',
    minLength: 8,
    format: 'password',
  })
  @MinLength(8, { message: 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร' })
  @IsNotEmpty({ message: 'รหัสผ่านห้ามว่าง' })
  password: string;

  @ApiProperty({
    description: 'บทบาทของผู้ใช้ (เฉพาะ APPLICANT หรือ EMPLOYER เท่านั้น)',
    enum: registerableRoles,
    example: UserRole.APPLICANT,
  })
  @IsIn(registerableRoles, {
    message: `บทบาทต้องเป็น ${registerableRoles.join(' หรือ ')} เท่านั้น`,
  })
  @IsNotEmpty({ message: 'กรุณาระบุบทบาท' })
  role: UserRole;
}
