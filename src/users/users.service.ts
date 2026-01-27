import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserDto } from './dto/user.dto';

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

  async getUserDetailsById(userId: string): Promise<UserDto | null> {
    const user = this.prisma.user.findUnique({
      where: { id: userId },
    });

    return user;
  }

  async getUserDetailsByEmail(email: string): Promise<UserDto | null> {
    const user = this.prisma.user.findUnique({
      where: { email },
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
}
