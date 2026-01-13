import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty } from 'class-validator';

export class AddUserToCompanyDto {
  @ApiProperty({
    description: 'อีเมลของผู้ใช้ที่ต้องการเพิ่มเข้าไปในบริษัท',
    example: 'user@example.com',
  })
  @IsNotEmpty({ message: 'อีเมลห้ามว่าง' })
  @IsEmail({}, { message: 'กรุณาใส่อีเมลที่ถูกต้อง' })
  email: string;
}
