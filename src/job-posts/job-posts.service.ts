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

    // 2. Validate weights (must add up to 100%)
    const skillWeight = createJobPostDto.skillWeight ?? 34;
    const educationWeight = createJobPostDto.educationWeight ?? 33;
    const experienceWeight = createJobPostDto.experienceWeight ?? 33;
    this.validateWeights(skillWeight, educationWeight, experienceWeight);

    // 3. สร้าง JobPost พร้อมกับ lookup data และ skillRequirements
    return this.prisma.$transaction(async (tx) => {
      // Handle location (create if not exists)
      let locationId = createJobPostDto.locationId;
      if (!locationId && createJobPostDto.location) {
        // Build where clause for location search
        const locationWhere: {
          city?: string | null;
          province?: string | null;
          country: string;
        } = {
          country: createJobPostDto.location.country,
        };

        if (createJobPostDto.location.city) {
          locationWhere.city = createJobPostDto.location.city;
        } else {
          locationWhere.city = null;
        }

        if (createJobPostDto.location.province) {
          locationWhere.province = createJobPostDto.location.province;
        } else {
          locationWhere.province = null;
        }

        // Check if location exists
        const existingLocation = await tx.location.findFirst({
          where: locationWhere,
        });

        if (existingLocation) {
          locationId = existingLocation.id;
        } else {
          const location = await tx.location.create({
            data: {
              city: createJobPostDto.location.city,
              province: createJobPostDto.location.province,
              country: createJobPostDto.location.country,
            },
          });
          locationId = location.id;
        }
      }

      // Handle employment type (create if not exists)
      let employmentTypeId = createJobPostDto.employmentTypeId;
      if (!employmentTypeId && createJobPostDto.employmentType) {
        const employmentType = await tx.employmentType.upsert({
          where: { name: createJobPostDto.employmentType },
          create: { name: createJobPostDto.employmentType },
          update: {},
        });
        employmentTypeId = employmentType.id;
      }

      // Handle experience level (create if not exists)
      let experienceLevelId = createJobPostDto.experienceLevelId;
      if (!experienceLevelId && createJobPostDto.experienceLevel) {
        const experienceLevel = await tx.experienceLevel.upsert({
          where: { name: createJobPostDto.experienceLevel },
          create: { name: createJobPostDto.experienceLevel },
          update: {},
        });
        experienceLevelId = experienceLevel.id;
      }

      // Handle category (create if not exists)
      let categoryId = createJobPostDto.categoryId;
      if (!categoryId && createJobPostDto.category) {
        const category = await tx.category.upsert({
          where: { name: createJobPostDto.category },
          create: { name: createJobPostDto.category },
          update: {},
        });
        categoryId = category.id;
      }

      // Handle skills (create if not exists)
      const skillIdsToUse: string[] = [];
      if (createJobPostDto.skillIds && createJobPostDto.skillIds.length > 0) {
        skillIdsToUse.push(...createJobPostDto.skillIds);
      } else if (
        createJobPostDto.skills &&
        createJobPostDto.skills.length > 0
      ) {
        for (const skillName of createJobPostDto.skills) {
          const skill = await tx.skill.upsert({
            where: { name: skillName },
            create: { name: skillName },
            update: {},
          });
          skillIdsToUse.push(skill.id);
        }
      }

      // Create job post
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

      // Add skill requirements
      if (skillIdsToUse.length > 0) {
        await tx.jobRequirement.createMany({
          data: skillIdsToUse.map((skillId) => ({
            jobPostId: jobPost.id,
            skillId,
          })),
        });
      }

      // Return job post with all relations
      return tx.jobPost.findUnique({
        where: { id: jobPost.id },
        include: this.jobPostInclude,
      });
    });
  }

  findAll() {
    return this.prisma.jobPost.findMany({
      include: this.jobPostInclude,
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

  async update(userId: string, id: string, updateJobPostDto: UpdateJobPostDto) {
    // Check if user belongs to the company that owns this job post
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.companyId) {
      throw new ForbiddenException(
        'You must be part of a company to update job posts.',
      );
    }

    const jobPost = await this.prisma.jobPost.findUnique({
      where: { id },
    });

    if (!jobPost) {
      throw new NotFoundException('Job post not found.');
    }

    if (jobPost.companyId !== user.companyId) {
      throw new ForbiddenException(
        'You can only update job posts from your own company.',
      );
    }

    // Validate weights if provided
    const skillWeight = updateJobPostDto.skillWeight ?? jobPost.skillWeight;
    const educationWeight =
      updateJobPostDto.educationWeight ?? jobPost.educationWeight;
    const experienceWeight =
      updateJobPostDto.experienceWeight ?? jobPost.experienceWeight;

    if (
      updateJobPostDto.skillWeight !== undefined ||
      updateJobPostDto.educationWeight !== undefined ||
      updateJobPostDto.experienceWeight !== undefined
    ) {
      this.validateWeights(skillWeight, educationWeight, experienceWeight);
    }

    return this.prisma.$transaction(async (tx) => {
      // Handle location update
      let locationId = updateJobPostDto.locationId ?? jobPost.locationId;
      if (!locationId && updateJobPostDto.location) {
        // Build where clause for location search
        const locationWhere: {
          city?: string | null;
          province?: string | null;
          country: string;
        } = {
          country: updateJobPostDto.location.country,
        };

        if (updateJobPostDto.location.city) {
          locationWhere.city = updateJobPostDto.location.city;
        } else {
          locationWhere.city = null;
        }

        if (updateJobPostDto.location.province) {
          locationWhere.province = updateJobPostDto.location.province;
        } else {
          locationWhere.province = null;
        }

        // Check if location exists
        const existingLocation = await tx.location.findFirst({
          where: locationWhere,
        });

        if (existingLocation) {
          locationId = existingLocation.id;
        } else {
          const location = await tx.location.create({
            data: {
              city: updateJobPostDto.location.city,
              province: updateJobPostDto.location.province,
              country: updateJobPostDto.location.country,
            },
          });
          locationId = location.id;
        }
      }

      // Handle other lookup fields
      let employmentTypeId =
        updateJobPostDto.employmentTypeId ?? jobPost.employmentTypeId;
      if (!employmentTypeId && updateJobPostDto.employmentType) {
        const employmentType = await tx.employmentType.upsert({
          where: { name: updateJobPostDto.employmentType },
          create: { name: updateJobPostDto.employmentType },
          update: {},
        });
        employmentTypeId = employmentType.id;
      }

      let experienceLevelId =
        updateJobPostDto.experienceLevelId ?? jobPost.experienceLevelId;
      if (!experienceLevelId && updateJobPostDto.experienceLevel) {
        const experienceLevel = await tx.experienceLevel.upsert({
          where: { name: updateJobPostDto.experienceLevel },
          create: { name: updateJobPostDto.experienceLevel },
          update: {},
        });
        experienceLevelId = experienceLevel.id;
      }

      let categoryId = updateJobPostDto.categoryId ?? jobPost.categoryId;
      if (!categoryId && updateJobPostDto.category) {
        const category = await tx.category.upsert({
          where: { name: updateJobPostDto.category },
          create: { name: updateJobPostDto.category },
          update: {},
        });
        categoryId = category.id;
      }

      // Handle skills update
      if (
        updateJobPostDto.skills ||
        (updateJobPostDto.skillIds && updateJobPostDto.skillIds.length > 0)
      ) {
        // Delete old skill requirements
        await tx.jobRequirement.deleteMany({
          where: { jobPostId: id },
        });

        // Add new skill requirements
        const skillIdsToUse: string[] = [];
        if (updateJobPostDto.skillIds && updateJobPostDto.skillIds.length > 0) {
          skillIdsToUse.push(...updateJobPostDto.skillIds);
        } else if (
          updateJobPostDto.skills &&
          updateJobPostDto.skills.length > 0
        ) {
          for (const skillName of updateJobPostDto.skills) {
            const skill = await tx.skill.upsert({
              where: { name: skillName },
              create: { name: skillName },
              update: {},
            });
            skillIdsToUse.push(skill.id);
          }
        }

        if (skillIdsToUse.length > 0) {
          await tx.jobRequirement.createMany({
            data: skillIdsToUse.map((skillId) => ({
              jobPostId: id,
              skillId,
            })),
          });
        }
      }

      // Update job post
      const updatedJobPost = await tx.jobPost.update({
        where: { id },
        data: {
          title: updateJobPostDto.title,
          description: updateJobPostDto.description,
          workplaceType: updateJobPostDto.workplaceType,
          salaryMin: updateJobPostDto.salaryMin,
          salaryMax: updateJobPostDto.salaryMax,
          currency: updateJobPostDto.currency,
          isActive: updateJobPostDto.isActive,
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

      return updatedJobPost;
    });
  }

  async remove(userId: string, id: string) {
    // Check if user belongs to the company that owns this job post
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.companyId) {
      throw new ForbiddenException(
        'You must be part of a company to delete job posts.',
      );
    }

    const jobPost = await this.prisma.jobPost.findUnique({
      where: { id },
    });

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
