import { $Enums } from '@prisma/client';

export class UserDto {
  readonly id: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly email: string;
  readonly password: string | null;
  readonly role: $Enums.UserRole;
  readonly googleId: string | null;
  readonly profilePictureUrl: string | null;
  readonly firstName: string | null;
  readonly lastName: string | null;
  readonly phone: string | null;
  readonly companyId: string | null;
}
