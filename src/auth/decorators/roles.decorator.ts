import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@prisma/client';

export const ROLES_KEY = 'roles';
// Decorator นี้สามารถรับ Role ได้หลายตัว (...roles)
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
