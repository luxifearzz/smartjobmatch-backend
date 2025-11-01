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

@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * สร้างบริษัทใหม่ และผูกกับ User ที่สร้าง
   */
  async create(userId: string, createCompanyDto: CreateCompanyDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found.');
    }

    if (user.companyId) {
      throw new ConflictException('คุณมีบริษัทอยู่แล้ว ไม่สามารถสร้างใหม่ได้');
    }

    // ใช้ Transaction เพื่อให้แน่ใจว่าถ้าขั้นตอนใดล้มเหลว จะ Rollback ทั้งหมด
    return this.prisma.$transaction(async (tx) => {
      // 1. สร้างบริษัท
      const company = await tx.company.create({
        data: createCompanyDto,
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
    return this.prisma.company.findMany();
  }

  /**
   * ดึงข้อมูลบริษัทเดียว (สำหรับ Public)
   */
  async findOne(id: string) {
    const company = await this.prisma.company.findUnique({
      where: { id },
    });
    if (!company) {
      throw new NotFoundException('ไม่พบบริษัทนี้');
    }
    return company;
  }

  /**
   * ดึงข้อมูลบริษัทของฉัน (สำหรับ Employer)
   */
  async findMyCompany(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { company: true },
    });

    if (!user) {
      throw new UnauthorizedException('User not found.');
    }

    if (!user.companyId || !user.company) {
      throw new NotFoundException('คุณยังไม่มีข้อมูลบริษัท');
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
      throw new ForbiddenException('คุณไม่มีบริษัทให้อัปเดต');
    }

    return this.prisma.company.update({
      where: { id: user.companyId },
      data: updateCompanyDto,
    });
  }

  /**
   * ลบบริษัท (สำหรับ Admin เท่านั้น)
   */
  async remove(id: string) {
    // (หมายเหตุ: คุณอาจต้องเพิ่ม Logic การจัดการ User และ JobPost ที่ผูกอยู่ก่อนลบ)
    try {
      return await this.prisma.company.delete({
        where: { id },
      });
    } catch (_) {
      throw new NotFoundException('ไม่พบบริษัทที่จะลบ');
    }
  }
}
