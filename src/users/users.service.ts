import { Injectable, NotFoundException } from '@nestjs/common';
import { UserJwtDto } from 'src/auth/dto/user-jwt.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    const users = this.prisma.user.findMany({
      omit: {
        password: true,
      },
    });
    return users;
  }

  getProfile(payload: UserJwtDto) {
    return this.prisma.user.findUnique({
      where: { id: payload.sub },
      omit: {
        password: true,
      },
      include: { profile: true },
    });
  }

  async updateProfile(userId: string, updateProfileDto: UpdateProfileDto) {
    return this.prisma.$transaction(async (tx) => {
      const { profilePictureUrl, ...profileData } = updateProfileDto;

      if (profilePictureUrl) {
        await tx.user.update({
          where: { id: userId },
          data: { profilePictureUrl },
        });
      }

      if (Object.keys(profileData).length > 0) {
        await tx.profile.update({
          where: { userId: userId },
          data: profileData,
        });
      }

      const updatedProfile = await tx.user.findUnique({
        where: { id: userId },
        include: {
          profile: true,
        },
        omit: {
          password: true,
        },
      });

      if (!updatedProfile) {
        throw new NotFoundException('Profile not found after update.');
      }

      return updatedProfile;
    });
  }
}
