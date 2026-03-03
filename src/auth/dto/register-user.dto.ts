import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { IsEmail, IsIn, IsNotEmpty, MinLength } from 'class-validator';

const registerableRoles = [UserRole.APPLICANT, UserRole.EMPLOYER];

export class RegisterUserDto {
  @ApiProperty({
    description: 'Email of the user',
    example: 'user@example.com',
  })
  @IsEmail({}, { message: 'Please enter a valid email' })
  @IsNotEmpty({ message: 'Email is required' })
  email!: string;

  @ApiProperty({
    description: 'Password of the user (at least 8 characters)',
    example: 'password123',
    minLength: 8,
    format: 'password',
  })
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @IsNotEmpty({ message: 'Password is required' })
  password!: string;

  @ApiProperty({
    description: 'Role of the user (must be either APPLICANT or EMPLOYER)',
    enum: registerableRoles,
    example: UserRole.APPLICANT,
  })
  @IsIn(registerableRoles, {
    message: `Role must be either ${registerableRoles.join(' or ')} only`,
  })
  @IsNotEmpty({ message: 'Role is required' })
  role!: UserRole;
}
