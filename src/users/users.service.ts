import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserDto } from './dto/user.dto';
import { BookmarkedAppliedCountDto } from './dto/bookmarked-applied-count.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly userInclude: Prisma.UserInclude = {
    profile: {
      select: {
        id: true,
      },
    },
    company: {
      select: {
        id: true,
      },
    },
  };

  findAll() {
    const users = this.prisma.user.findMany({
      omit: {
        password: true,
      },
    });
    return users;
  }

  async getUserDetailsById(userId: string): Promise<UserDto | null> {
    const user = this.prisma.user.findUnique({
      where: { id: userId },
      omit: {
        password: true,
      },
    });

    return user;
  }

  async getUserDetailsByEmail(email: string): Promise<UserDto | null> {
    const user = this.prisma.user.findUnique({
      where: { email },
      omit: {
        password: true,
      },
    });

    return user;
  }

  async update(userId: string, updateUserDto: UpdateUserDto) {
    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data: updateUserDto,
      });
    } catch (_) {
      throw new NotFoundException('User not found.');
    }
  }

  async delete(userId: string) {
    try {
      return await this.prisma.user.delete({
        where: { id: userId },
      });
    } catch (_) {
      throw new NotFoundException('User not found.');
    }
  }

  async getBookmarkedAndAppliedCount(
    userId?: string,
  ): Promise<BookmarkedAppliedCountDto> {
    if (!userId) return { bookmarkedCount: 0, appliedCount: 0 };

    const [bookmarkedJobCount, profile] = await Promise.all([
      this.prisma.bookmarkedJob.count({
        where: {
          userId,
          jobPost: {
            isActive: true,
            applications: { none: { profile: { userId } } },
          },
        },
      }),
      this.prisma.profile.findUnique({ where: { userId } }),
    ]);

    if (!profile) return { bookmarkedCount: 0, appliedCount: 0 };

    const appliedJobCount = await this.prisma.application.count({
      where: { profileId: profile.id },
    });

    return {
      bookmarkedCount: bookmarkedJobCount,
      appliedCount: appliedJobCount,
    };
  }
}
