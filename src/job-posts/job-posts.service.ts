import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { CreateJobPostDto } from './dto/create-job-post.dto';
import { UpdateJobPostDto } from './dto/update-job-post.dto';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class JobPostsService {
  constructor(private prisma: PrismaService) {}

  /**
   * สร้างประกาศงานใหม่ (เฉพาะ Employer ที่อยู่ในบริษัท)
   */
  async create(userId: string, createJobPostDto: CreateJobPostDto) {
    // 1. ตรวจสอบว่าผู้ใช้อยู่ในบริษัทหรือไม่
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found.');
    }

    if (!user.companyId) {
      throw new ForbiddenException(
        'คุณต้องอยู่ในบริษัทก่อนจึงจะสามารถสร้างประกาศงานได้',
      );
    }

    // 2. ตรวจสอบว่ามี locationId, employmentTypeId, experienceLevelId, categoryId ที่ระบุหรือไม่ (ถ้ามี)
    if (createJobPostDto.locationId) {
      const location = await this.prisma.location.findUnique({
        where: { id: createJobPostDto.locationId },
      });
      if (!location) {
        throw new NotFoundException('ไม่พบสถานที่ที่ระบุ');
      }
    }

    if (createJobPostDto.employmentTypeId) {
      const employmentType = await this.prisma.employmentType.findUnique({
        where: { id: createJobPostDto.employmentTypeId },
      });
      if (!employmentType) {
        throw new NotFoundException('ไม่พบประเภทการจ้างงานที่ระบุ');
      }
    }

    if (createJobPostDto.experienceLevelId) {
      const experienceLevel = await this.prisma.experienceLevel.findUnique({
        where: { id: createJobPostDto.experienceLevelId },
      });
      if (!experienceLevel) {
        throw new NotFoundException('ไม่พบระดับประสบการณ์ที่ระบุ');
      }
    }

    if (createJobPostDto.categoryId) {
      const category = await this.prisma.category.findUnique({
        where: { id: createJobPostDto.categoryId },
      });
      if (!category) {
        throw new NotFoundException('ไม่พบหมวดหมู่งานที่ระบุ');
      }
    }

    // 3. ตรวจสอบ skillIds ถ้ามี
    if (createJobPostDto.skillIds && createJobPostDto.skillIds.length > 0) {
      const skills = await this.prisma.skill.findMany({
        where: {
          id: { in: createJobPostDto.skillIds },
        },
      });
      if (skills.length !== createJobPostDto.skillIds.length) {
        throw new NotFoundException('ไม่พบทักษะบางรายการที่ระบุ');
      }
    }

    // 4. สร้าง JobPost พร้อมกับ skillRequirements (ถ้ามี)
    return this.prisma.$transaction(async (tx) => {
      const jobPost = await tx.jobPost.create({
        data: {
          title: createJobPostDto.title,
          description: createJobPostDto.description,
          workplaceType: createJobPostDto.workplaceType,
          salaryMin: createJobPostDto.salaryMin,
          salaryMax: createJobPostDto.salaryMax,
          currency: createJobPostDto.currency,
          isActive: createJobPostDto.isActive ?? true,
          companyId: user.companyId!,
          locationId: createJobPostDto.locationId,
          employmentTypeId: createJobPostDto.employmentTypeId,
          experienceLevelId: createJobPostDto.experienceLevelId,
          categoryId: createJobPostDto.categoryId,
          skillWeight: createJobPostDto.skillWeight ?? 1,
          educationWeight: createJobPostDto.educationWeight ?? 1,
          experienceWeight: createJobPostDto.experienceWeight ?? 1,
        },
        include: {
          company: {
            select: {
              id: true,
              name: true,
              logoUrl: true,
            },
          },
          location: true,
          employmentType: true,
          experienceLevel: true,
          category: true,
          skillRequirements: {
            include: {
              skill: true,
            },
          },
        },
      });

      // 5. เพิ่ม skillRequirements ถ้ามี
      if (createJobPostDto.skillIds && createJobPostDto.skillIds.length > 0) {
        await tx.jobRequirement.createMany({
          data: createJobPostDto.skillIds.map((skillId) => ({
            jobPostId: jobPost.id,
            skillId,
          })),
        });

        // ดึงข้อมูล jobPost ใหม่พร้อม skillRequirements
        return tx.jobPost.findUnique({
          where: { id: jobPost.id },
          include: {
            company: {
              select: {
                id: true,
                name: true,
                logoUrl: true,
              },
            },
            location: true,
            employmentType: true,
            experienceLevel: true,
            category: true,
            skillRequirements: {
              include: {
                skill: true,
              },
            },
          },
        });
      }

      return jobPost;
    });
  }

  findAll() {
    return this.prisma.jobPost.findMany({});
  }

  findOne(id: number) {
    return `This action returns a #${id} jobPost`;
  }

  update(id: number, updateJobPostDto: UpdateJobPostDto) {
    return `This action updates a #${id} jobPost`;
  }

  remove(id: number) {
    return `This action removes a #${id} jobPost`;
  }
}
