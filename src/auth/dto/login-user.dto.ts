import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, MinLength } from 'class-validator';

export class LoginUserDto {
  @ApiProperty({
    description: 'อีเมลของผู้ใช้งาน',
    example: 'user@example.com',
  })
  @IsEmail({}, { message: 'กรุณาใส่อีเมลที่ถูกต้อง' })
  @IsNotEmpty({ message: 'อีเมลห้ามว่าง' })
  email: string;

  @ApiProperty({
    description: 'รหัสผ่านสำหรับเข้าสู่ระบบ',
    example: 'password123',
    format: 'password',
  })
  @IsNotEmpty({ message: 'รหัสผ่านห้ามว่าง' })
  password: string;
}
