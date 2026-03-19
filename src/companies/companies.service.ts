import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateCompanyDto } from './dto/create-company.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { AddUserToCompanyDto } from './dto/add-user-to-company.dto';
import { UsersService } from 'src/users/users.service';
import { CompanyDto } from './dto/company.dto';
import { UserDto } from 'src/users/dto/user.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly userService: UsersService,
  ) {}

  private readonly companyInclude: Prisma.CompanyInclude = {
    jobPosts: {
      select: {
        id: true,
        title: true,
        description: true,
        salaryMin: true,
        salaryMax: true,
        currency: true,
        isActive: true,
        workplaceType: true,
        postedAt: true,
        location: true,
        employmentType: true,
        category: true,
        applications: {
          select: {
            id: true,
            status: true,
            appliedAt: true,
          },
        },
      },
      orderBy: {
        postedAt: 'desc',
      },
    },
  } as const;

  private readonly companyIncludeIsActive: Prisma.CompanyInclude = {
    jobPosts: {
      where: { isActive: true },
      select: {
        id: true,
        title: true,
        description: true,
        salaryMin: true,
        salaryMax: true,
        currency: true,
        isActive: true,
        workplaceType: true,
        postedAt: true,
        location: true,
        employmentType: true,
        category: true,
        applications: {
          select: {
            id: true,
            status: true,
            appliedAt: true,
          },
        },
      },
      orderBy: {
        postedAt: 'desc',
      },
    },
  } as const;

  /**
   * สร้างบริษัทใหม่ และผูกกับ User ที่สร้าง
   */
  async create(
    userId: string,
    createCompanyDto: CreateCompanyDto,
  ): Promise<CompanyDto> {
    const user = await this.userService.getUserDetailsById(userId);

    if (user == null) {
      throw new UnauthorizedException('User not found.');
    }

    if (user.companyId) {
      throw new ConflictException(
        'You already have a company and cannot create a new one.',
      );
    }

    // ใช้ Transaction เพื่อให้แน่ใจว่าถ้าขั้นตอนใดล้มเหลว จะ Rollback ทั้งหมด
    return this.prisma.$transaction(async (tx) => {
      // 1. สร้างบริษัท
      const company = await tx.company.create({
        data: createCompanyDto,
        include: this.companyInclude,
      });

      // 2. อัปเดต User ให้ผูกกับ companyId ใหม่
      await tx.user.update({
        where: { id: userId },
        data: { companyId: company.id },
      });

      return company;
    });
  }

  /**
   * ดึงข้อมูลบริษัททั้งหมด (สำหรับ Public)
   */
  findAll() {
    return this.prisma.company.findMany({ include: this.companyInclude });
  }

  /**
   * ดึงข้อมูลบริษัทเดียว (สำหรับ Public)
   */
  async findOne(id: string) {
    const company = await this.prisma.company.findUnique({
      where: { id },
      include: this.companyIncludeIsActive,
    });
    if (!company) {
      throw new NotFoundException('Company not found.');
    }
    return company;
  }

  /**
   * ดึงข้อมูลบริษัทของฉัน (สำหรับ Employer)
   */
  async findMyCompany(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        company: {
          include: this.companyInclude,
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found.');
    }

    if (!user.companyId || !user.company) {
      throw new NotFoundException('You do not have a company.');
    }

    return user.company;
  }

  /**
   * อัปเดตข้อมูลบริษัทของฉัน (สำหรับ Employer)
   */
  async updateMyCompany(userId: string, updateCompanyDto: UpdateCompanyDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found.');
    }

    if (!user.companyId) {
      throw new ForbiddenException('You must be part of a company.');
    }

    return this.prisma.company.update({
      where: { id: user.companyId },
      data: updateCompanyDto,
      include: this.companyInclude,
    });
  }

  /**
   * เพิ่มผู้ใช้อื่นเข้าไปในบริษัท (เฉพาะผู้ใช้ที่อยู่ในบริษัทแล้วเท่านั้น)
   */
  async addUserToCompany(
    userId: string,
    addUserToCompanyDto: AddUserToCompanyDto,
  ): Promise<UserDto> {
    // 1. ตรวจสอบว่าผู้ใช้ปัจจุบันอยู่ในบริษัทหรือไม่
    const currentUser = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!currentUser) {
      throw new UnauthorizedException('User not found.');
    }

    if (!currentUser.companyId) {
      throw new ForbiddenException(
        'You must be part of a company to add users.',
      );
    }

    // 2. ค้นหาผู้ใช้ที่ต้องการเพิ่มด้วยอีเมล
    const targetUser = await this.prisma.user.findUnique({
      where: { email: addUserToCompanyDto.email },
    });
    if (!targetUser) {
      throw new NotFoundException('Target user not found.');
    }

    // 3. ตรวจสอบว่าผู้ใช้ที่ต้องการเพิ่มอยู่ในบริษัทอื่นอยู่แล้วหรือไม่
    if (targetUser.companyId) {
      if (targetUser.companyId === currentUser.companyId) {
        throw new ConflictException('Target user is already in your company.');
      }
      throw new ConflictException('Target user is already in another company.');
    }

    // 4. เพิ่มผู้ใช้เข้าไปในบริษัทเดียวกัน
    return this.prisma.user.update({
      where: { id: targetUser.id },
      data: { companyId: currentUser.companyId },
    });
  }

  /**
   * Delete a company (for Admin only)
   */
  async deleteMyCompany(userId: string) {
    // (หมายเหตุ: อาจต้องเพิ่ม Logic การจัดการ User และ JobPost ที่ผูกอยู่ก่อนลบ)
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { companyId: true },
      });

      const companyId = user?.companyId;
      if (!companyId) {
        throw new NotFoundException('Company not found.');
      }

      return await this.prisma.company.delete({
        where: { id: companyId },
      });
    } catch (_) {
      throw new NotFoundException('Company not found.');
    }
  }
}
