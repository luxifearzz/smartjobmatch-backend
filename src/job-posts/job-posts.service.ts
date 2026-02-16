import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { CreateJobPostDto } from './dto/create-job-post.dto';
import { UpdateJobPostDto } from './dto/update-job-post.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { Prisma } from '@prisma/client';

type SkillInput = {
  skillIds?: string[];
  skills?: string[];
};

type NameUpsertDelegate = {
  upsert(args: {
    where: { name: string };
    create: { name: string };
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    update: {};
  }): Promise<{ id: string }>;
};

@Injectable()
export class JobPostsService {
  constructor(private prisma: PrismaService) {}

  private readonly jobPostInclude = {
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
    applications: {
      include: {
        profile: {
          include: {
            user: {
              omit: {
                password: true,
              },
            },
          },
        },
        aiAnalysisResult: true,
      },
    },
  } as const;

  /**
   * Validate weights add up to 100%
   */
  private validateWeights(
    skillWeight: number,
    educationWeight: number,
    experienceWeight: number,
  ) {
    const total = skillWeight + educationWeight + experienceWeight;
    if (total !== 100) {
      throw new BadRequestException(
        `Weights must add up to 100%. Current total: ${total}%`,
      );
    }
  }

  private async resolveLocation(
    tx: Prisma.TransactionClient,
    options: {
      locationId?: string | null;
      location?: {
        city?: string;
        province?: string;
        country: string;
      };
      currentId?: string | null;
    },
  ): Promise<string | undefined> {
    const { locationId, location, currentId } = options;

    if (locationId) return locationId;
    if (!location) return currentId ?? undefined;

    const existing = await tx.location.findFirst({
      where: {
        city: location.city ?? null,
        province: location.province ?? null,
        country: location.country,
      },
    });

    if (existing) return existing.id;

    const created = await tx.location.create({
      data: {
        city: location.city,
        province: location.province,
        country: location.country,
      },
    });

    return created.id;
  }
  private async resolveLookupByName<T extends NameUpsertDelegate>(
    delegate: T,
    options: {
      id?: string | null;
      name?: string | null;
      currentId?: string | null;
    },
  ): Promise<string | undefined> {
    const { id, name, currentId } = options;

    if (id) return id;
    if (!name) return currentId ?? undefined;

    const record = await delegate.upsert({
      where: { name },
      create: { name },
      update: {},
    });

    return record.id;
  }
  private async resolveSkills(
    tx: Prisma.TransactionClient,
    input: SkillInput,
  ): Promise<string[]> {
    if (input.skillIds?.length) {
      return input.skillIds;
    }

    if (!input.skills?.length) {
      return [];
    }

    const skills = await Promise.all(
      input.skills.map((skillName) =>
        tx.skill.upsert({
          where: { name: skillName },
          create: { name: skillName },
          update: {},
        }),
      ),
    );

    return skills.map((s) => s.id);
  }

  async create(userId: string, createJobPostDto: CreateJobPostDto) {
    // 1️⃣ Validate user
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

    // 2️⃣ Validate weights
    const skillWeight = createJobPostDto.skillWeight ?? 34;
    const educationWeight = createJobPostDto.educationWeight ?? 33;
    const experienceWeight = createJobPostDto.experienceWeight ?? 33;
    this.validateWeights(skillWeight, educationWeight, experienceWeight);

    // 3️⃣ Transaction
    return this.prisma.$transaction(async (tx) => {
      /**
       * ==========================================
       * 🔥 PARALLEL LOOKUP RESOLUTION
       * ==========================================
       */

      const [
        locationId,
        employmentTypeId,
        experienceLevelId,
        categoryId,
        skillIdsToUse,
      ] = await Promise.all([
        this.resolveLocation(tx, {
          locationId: createJobPostDto.locationId,
          location: createJobPostDto.location,
        }),
        this.resolveLookupByName(tx.employmentType, {
          id: createJobPostDto.employmentTypeId,
          name: createJobPostDto.employmentType,
        }),
        this.resolveLookupByName(tx.experienceLevel, {
          id: createJobPostDto.experienceLevelId,
          name: createJobPostDto.experienceLevel,
        }),
        this.resolveLookupByName(tx.category, {
          id: createJobPostDto.categoryId,
          name: createJobPostDto.category,
        }),
        this.resolveSkills(tx, createJobPostDto),
      ]);

      /**
       * ==========================================
       * 🏗 CREATE JOB POST
       * ==========================================
       */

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
          locationId,
          employmentTypeId,
          experienceLevelId,
          categoryId,
          skillWeight,
          educationWeight,
          experienceWeight,
        },
      });

      /**
       * ==========================================
       * 🔗 CREATE SKILL REQUIREMENTS
       * ==========================================
       */

      if (skillIdsToUse.length > 0) {
        await tx.jobRequirement.createMany({
          data: skillIdsToUse.map((skillId) => ({
            jobPostId: jobPost.id,
            skillId,
          })),
          skipDuplicates: true, // กัน edge case
        });
      }

      /**
       * ==========================================
       * 📦 RETURN WITH RELATIONS
       * ==========================================
       */

      return tx.jobPost.findUnique({
        where: { id: jobPost.id },
        include: this.jobPostInclude,
      });
    });
  }

  findAll(userId?: string) {
    return this.prisma.jobPost.findMany({
      where: { isActive: true },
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

  async findOne(id: string, userId?: string) {
    // First, get the job post to check ownership
    const jobPost = await this.prisma.jobPost.findUnique({
      where: { id },
    });

    if (!jobPost) {
      throw new NotFoundException('Job post not found.');
    }

    // Check if viewer is from the owner company
    let isOwnerCompany = false;
    if (userId) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { companyId: true },
      });
      isOwnerCompany = user?.companyId === jobPost.companyId;
    }

    // Conditionally include applications based on ownership
    const include = {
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
      ...(isOwnerCompany && {
        applications: {
          include: {
            profile: {
              include: {
                user: {
                  omit: {
                    password: true,
                  },
                },
              },
            },
            aiAnalysisResult: true,
          },
        },
      }),
    } as const;

    return this.prisma.jobPost.findUnique({
      where: { id },
      include,
    });
  }

  async getApplicationsForJobPost(userId: string, jobPostId: string) {
    // Viewer must be in a company and that company must own this job post
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { companyId: true },
    });

    if (!user?.companyId) {
      throw new ForbiddenException(
        'You must be part of a company to view applications for a job post.',
      );
    }

    const jobPost = await this.prisma.jobPost.findUnique({
      where: { id: jobPostId },
      select: { companyId: true },
    });

    if (!jobPost) {
      throw new NotFoundException('Job post not found.');
    }

    if (jobPost.companyId !== user.companyId) {
      throw new ForbiddenException(
        'You can only view applications for job posts owned by your company.',
      );
    }

    const jobPostWithApps = await this.prisma.jobPost.findUnique({
      where: { id: jobPostId },
      include: {
        applications: {
          include: {
            profile: {
              include: {
                user: {
                  omit: {
                    password: true,
                  },
                },
                experiences: true,
                educations: {
                  include: {
                    degreeLevel: true,
                  },
                },
                skills: {
                  include: {
                    skill: true,
                  },
                },
              },
            },
            aiAnalysisResult: true,
          },
          orderBy: {
            appliedAt: 'desc',
          },
        },
      },
    });

    // Should not happen because we already checked, but keep safe
    if (!jobPostWithApps) {
      throw new NotFoundException('Job post not found.');
    }

    return jobPostWithApps.applications;
  }

  async getMyCompanyJobPosts(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.companyId) {
      throw new ForbiddenException(
        'You must be part of a company to view job posts.',
      );
    }

    return this.prisma.jobPost.findMany({
      where: { companyId: user.companyId },
      include: this.jobPostInclude,
      orderBy: {
        postedAt: 'desc',
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateJobPostDto) {
    /**
     * ==========================================
     * 🔥 PARALLEL FETCH (ก่อนเข้า transaction)
     * ==========================================
     */
    const [user, jobPost] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId } }),
      this.prisma.jobPost.findUnique({ where: { id } }),
    ]);

    if (!user || !user.companyId) {
      throw new ForbiddenException(
        'You must be part of a company to update job posts.',
      );
    }

    if (!jobPost) {
      throw new NotFoundException('Job post not found.');
    }

    if (jobPost.companyId !== user.companyId) {
      throw new ForbiddenException(
        'You can only update job posts from your own company.',
      );
    }

    /**
     * ==========================================
     * 🎯 Validate Weights
     * ==========================================
     */

    const skillWeight = dto.skillWeight ?? jobPost.skillWeight;
    const educationWeight = dto.educationWeight ?? jobPost.educationWeight;
    const experienceWeight = dto.experienceWeight ?? jobPost.experienceWeight;

    if (
      dto.skillWeight !== undefined ||
      dto.educationWeight !== undefined ||
      dto.experienceWeight !== undefined
    ) {
      this.validateWeights(skillWeight, educationWeight, experienceWeight);
    }

    /**
     * ==========================================
     * 🔒 TRANSACTION
     * ==========================================
     */

    return this.prisma.$transaction(async (tx) => {
      const [locationId, employmentTypeId, experienceLevelId, categoryId] =
        await Promise.all([
          this.resolveLocation(tx, {
            locationId: dto.locationId,
            location: dto.location,
            currentId: jobPost.locationId,
          }),
          this.resolveLookupByName(tx.employmentType, {
            id: dto.employmentTypeId,
            name: dto.employmentType,
            currentId: jobPost.employmentTypeId,
          }),
          this.resolveLookupByName(tx.experienceLevel, {
            id: dto.experienceLevelId,
            name: dto.experienceLevel,
            currentId: jobPost.experienceLevelId,
          }),
          this.resolveLookupByName(tx.category, {
            id: dto.categoryId,
            name: dto.category,
            currentId: jobPost.categoryId,
          }),
        ]);

      /**
       * 🔥 Skill Handling (ถ้ามีการอัปเดต)
       */
      if (dto.skills !== undefined || dto.skillIds !== undefined) {
        await tx.jobRequirement.deleteMany({
          where: { jobPostId: id },
        });

        const skillIdsToUse = await this.resolveSkills(tx, dto);

        if (skillIdsToUse.length > 0) {
          await tx.jobRequirement.createMany({
            data: skillIdsToUse.map((skillId) => ({
              jobPostId: id,
              skillId,
            })),
            skipDuplicates: true,
          });
        }
      }

      /**
       * 🔥 Update JobPost
       */
      return tx.jobPost.update({
        where: { id },
        data: {
          title: dto.title,
          description: dto.description,
          workplaceType: dto.workplaceType,
          salaryMin: dto.salaryMin,
          salaryMax: dto.salaryMax,
          currency: dto.currency,
          isActive: dto.isActive,
          locationId,
          employmentTypeId,
          experienceLevelId,
          categoryId,
          skillWeight,
          educationWeight,
          experienceWeight,
        },
        include: this.jobPostInclude,
      });
    });
  }

  async remove(userId: string, id: string) {
    // Check if user belongs to the company that owns this job post
    const [user, jobPost] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId } }),
      this.prisma.jobPost.findUnique({ where: { id } }),
    ]);

    if (!user || !user.companyId) {
      throw new ForbiddenException(
        'You must be part of a company to delete job posts.',
      );
    }

    if (!jobPost) {
      throw new NotFoundException('Job post not found.');
    }

    if (jobPost.companyId !== user.companyId) {
      throw new ForbiddenException(
        'You can only delete job posts from your own company.',
      );
    }

    try {
      return await this.prisma.jobPost.delete({
        where: { id },
      });
    } catch (_) {
      throw new NotFoundException('Job post not found.');
    }
  }
}
