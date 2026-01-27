import { ConflictException, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { plainToInstance } from 'class-transformer';
import { PrismaService } from 'src/prisma/prisma.service';
import { RegisterUserDto } from './dto/register-user.dto';
import { UserJwtDto } from './dto/user-jwt.dto';
import { UsersService } from 'src/users/users.service';
import { UserRole } from '@prisma/client';
import { ProfilesService } from 'src/profiles/profiles.service';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private userService: UsersService,
    private profileService: ProfilesService,
  ) {}

  async register(registerUserDto: RegisterUserDto) {
    const { email, password, role } = registerUserDto;

    const existingUser = await this.userService.getUserDetailsByEmail(email);
    if (existingUser) {
      throw new ConflictException('อีเมลนี้ถูกใช้งานแล้ว');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await this.prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        role,
      },
    });

    if (role == UserRole.APPLICANT) {
      await this.profileService.createEmpty(user.id);
    }

    const { password: _, ...result } = user;

    return result;
  }

  async login(user: UserJwtDto) {
    const payload = { sub: user.sub, email: user.email, role: user.role };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      message: 'เข้าสู่ระบบสำเร็จ',
      accessToken,
    };
  }

  async validateUser(email: string, pass: string): Promise<UserJwtDto | null> {
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (user && (await bcrypt.compare(pass, user.password!))) {
      const { password: _, id, ...result } = user;

      const payload = {
        sub: id,
        ...result,
      };

      return plainToInstance(UserJwtDto, payload);
    }
    return null;
  }
}
