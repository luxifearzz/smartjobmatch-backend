import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Exclude, Expose } from 'class-transformer';
import { IsEmail, IsNotEmpty } from 'class-validator';

@Exclude()
export class UserJwtDto {
  @Expose()
  @ApiProperty({
    description: 'Unique identifier for the user (UUID)',
    example: 'a1b2c3d4-e5f6-7890-1234-56789abcdef0',
  })
  readonly sub!: string;

  @Expose()
  @ApiProperty({
    description: 'Email address for user login',
    example: 'user@example.com',
  })
  @IsEmail({}, { message: 'Please enter a valid email address' })
  @IsNotEmpty({ message: 'Email address is required' })
  readonly email!: string;

  @Expose()
  @ApiProperty({
    description: 'User role',
    example: 'APPLICANT',
    enum: UserRole,
  })
  readonly role!: string;
}
