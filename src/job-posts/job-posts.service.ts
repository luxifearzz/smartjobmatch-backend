import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AiService } from 'src/ai/ai.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateJobPostDto } from './dto/create-job-post.dto';
import { UpdateJobPostDto } from './dto/update-job-post.dto';
import { FindAllJobsDto } from './dto/find-all-jobs.dto';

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

const jobWithRelationsInclude = {
  skillRequirements: { include: { skill: true } },
  company: true,
  location: true,
  employmentType: true,
  experienceLevel: true,
  category: true, // ✅ เพิ่ม: ดึงข้อมูลหมวดหมู่มาด้วย
} satisfies Prisma.JobPostInclude;

type JobWithRelations = Prisma.JobPostGetPayload<{
  include: typeof jobWithRelationsInclude;
}>;

const profileWithRelationsInclude = {
  skills: { include: { skill: true } },
  experiences: true,
  educations: true,
  applications: { select: { jobPostId: true } },
  interestedCategories: {
    select: { id: true, name: true }, // ดึง name มาด้วยเผื่อใช้ใน summary
  },
} satisfies Prisma.ProfileInclude;

type ProfileWithRelations = Prisma.ProfileGetPayload<{
  include: typeof profileWithRelationsInclude;
}>;

@Injectable()
export class JobPostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
  ) {}

  private readonly jobPostInclude = {
    company: {
      select: {
        id: true,
        name: true,
        logoUrl: true,
      },
    },
    location: { omit: { id: true } },
    employmentType: { select: { name: true } },
    experienceLevel: { select: { name: true } },
    category: true,
    skillRequirements: {
      select: {
        skill: {
          select: {
            name: true,
          },
        },
      },
    },
    educationRequirements: {
      select: {
        fieldOfStudy: true,
        isOptional: true,
        degreeLevel: {
          select: {
            code: true,
            name: true,
          },
        },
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

    // 1. ลองค้นหาดูก่อน (Check)
    const existing = await tx.location.findFirst({
      where: {
        city: location.city ?? null,
        province: location.province ?? null,
        country: location.country,
      },
    });

    if (existing) return existing.id;

    // 2. ถ้าไม่มี ให้พยายามสร้าง (Act)
    try {
      const created = await tx.location.create({
        data: {
          city: location.city,
          province: location.province,
          country: location.country,
        },
      });
      return created.id;
    } catch (error) {
      // 3. 🔥 ดักจับ Race Condition: ถ้ามี Request อื่นแย่งสร้างไปก่อนหน้านี้ในเสี้ยววินาที
      // ฐานข้อมูลจะโยน Error P2002 ออกมา
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        // ให้ไปดึงข้อมูลตัวที่เพิ่งถูกคนอื่นสร้างเสร็จมาใช้แทน
        const raceExisting = await tx.location.findFirst({
          where: {
            city: location.city ?? null,
            province: location.province ?? null,
            country: location.country,
          },
        });

        if (raceExisting) return raceExisting.id;
      }

      // ถ้าเป็น Error ชนิดอื่นที่ไม่ใช่ข้อมูลซ้ำ ให้โยน Error ตามปกติ
      throw error;
    }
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
        'You must be part of a company to create job posts.',
      );
    }

    // 2️⃣ Validate weights
    const skillWeight = createJobPostDto.skillWeight ?? 34;
    const educationWeight = createJobPostDto.educationWeight ?? 33;
    const experienceWeight = createJobPostDto.experienceWeight ?? 33;
    this.validateWeights(skillWeight, educationWeight, experienceWeight);

    // 3️⃣ Transaction
    return this.prisma.$transaction(
      async (tx) => {
        /**
         * ==========================================
         * 🔥 PARALLEL LOOKUP RESOLUTION
         * ==========================================
         */

        // 🆕 เตรียมการ Resolve ระดับการศึกษาทั้งหมด (ถ้ามีการส่งเข้ามา)
        const resolveEducationsPromise = async () => {
          if (!createJobPostDto.educationRequirements?.length) return [];

          return Promise.all(
            createJobPostDto.educationRequirements.map(async (edu) => {
              const degreeLevelId = await this.prisma.degreeLevel.findUnique({
                where: {
                  code: edu.degreeLevelCode,
                },
                select: { id: true },
              });

              if (!degreeLevelId) {
                throw new BadRequestException(
                  'Degree Level information must be specified by degree code.',
                );
              }

              return {
                degreeLevelId: degreeLevelId.id,
                fieldOfStudy: edu.fieldOfStudy,
                isOptional: edu.isOptional ?? false,
              };
            }),
          );
        };

        const [
          locationId,
          employmentTypeId,
          experienceLevelId,
          categoryId,
          skillIdsToUse,
          resolvedEducations,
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
          this.prisma.category
            .findUnique({
              where: { name: createJobPostDto.category },
              select: { id: true },
            })
            .then((cat) => cat?.id),
          this.resolveSkills(tx, createJobPostDto),
          resolveEducationsPromise(),
        ]);

        if (!categoryId) {
          throw new BadRequestException(
            `Category "${createJobPostDto.category}" not found and cannot be created automatically. Please choose an existing category.`,
          );
        }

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

        // 🆕 สร้าง Education Requirements
        if (resolvedEducations.length > 0) {
          await tx.jobEducationRequirement.createMany({
            data: resolvedEducations.map((edu) => ({
              jobPostId: jobPost.id,
              degreeLevelId: edu.degreeLevelId,
              fieldOfStudy: edu.fieldOfStudy,
              isOptional: edu.isOptional,
            })),
            skipDuplicates: true,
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
      },
      {
        maxWait: 5000, // เวลาสูงสุดที่ยอมรอเพื่อขอ Connection จาก Database (default: 2000ms)
        timeout: 15000, // เวลาสูงสุดที่ยอมให้ Transaction นี้ทำงานจนเสร็จ (default: 5000ms)
      },
    );
  }

  async findAll(userId: string | undefined, dto: FindAllJobsDto) {
    // 1. รับค่าตัวแปร filter เพิ่มเติมมาจาก dto
    const {
      query,
      location,
      workplaceType,
      employmentType,
      salaryMin,
      salaryMax,
      category,
      page = 1,
      limit = 20,
    } = dto;

    const tokens = query?.toLowerCase().split(' ').filter(Boolean);

    // คำนวณจุดเริ่มต้น (Offset)
    const skip = (page - 1) * limit;

    let profileId: string | null = null;
    let profileUpdatedAt: Date | null = null;

    if (userId) {
      const profile = await this.prisma.profile.findUnique({
        where: { userId },
        select: { id: true, updatedAt: true },
      });
      // ใช้ || null เพื่อป้องกันกรณีเป็น undefined
      profileId = profile?.id || null;
      profileUpdatedAt = profile?.updatedAt || null;
    }

    // สร้าง Array เก็บเงื่อนไข WHERE พื้นฐาน
    const conditions: Prisma.Sql[] = [Prisma.sql`jp."isActive" = true`];

    // --- Dynamic JOINs ---
    let categoryJoin = Prisma.empty;
    let locationJoin = Prisma.empty;
    let applicationJoin = Prisma.empty;
    let employmentTypeJoin = Prisma.empty;

    // A. เงื่อนไขค้นหาด้วย Query (Keywords)
    if (tokens && tokens.length > 0) {
      categoryJoin = Prisma.sql`LEFT JOIN "Category" c ON jp."categoryId" = c.id`;
      const titleConditions = tokens.map(
        (token) => Prisma.sql`jp.title ILIKE ${'%' + token + '%'}`,
      );
      conditions.push(Prisma.sql`(
          ${Prisma.join(titleConditions, ' OR ')} 
          OR c.keywords && ARRAY[${Prisma.join(tokens)}]::text[]
      )`);
    }

    // B. เงื่อนไขค้นหาด้วย Location
    if (location && location.trim() !== '') {
      const locSearch = `%${location.trim()}%`;
      locationJoin = Prisma.sql`LEFT JOIN "Location" l ON jp."locationId" = l.id`;
      conditions.push(Prisma.sql`(
          l.city ILIKE ${locSearch} OR 
          l.province ILIKE ${locSearch} OR 
          l.country ILIKE ${locSearch}
      )`);
    }

    // C. Filter ด้วย Workplace Type
    if (workplaceType) {
      conditions.push(Prisma.sql`jp."workplaceType"::text = ${workplaceType}`);
    }

    // D. Filter ด้วย Employment Type
    if (employmentType && employmentType.trim() !== '') {
      employmentTypeJoin = Prisma.sql`LEFT JOIN "EmploymentType" et ON jp."employmentTypeId" = et.id`;
      conditions.push(Prisma.sql`et.name = ${employmentType}`);
    }

    // E. Filter ด้วย Salary (เงินเดือน)
    if (salaryMin !== undefined) {
      conditions.push(Prisma.sql`jp."salaryMax" >= ${salaryMin}`);
    }
    if (salaryMax !== undefined) {
      conditions.push(Prisma.sql`jp."salaryMin" <= ${salaryMax}`);
    }

    // F. Filter ด้วย Category (ชื่อหมวดหมู่)
    if (category && category.trim() !== '') {
      if (!tokens || tokens.length === 0) {
        categoryJoin = Prisma.sql`LEFT JOIN "Category" c ON jp."categoryId" = c.id`;
      }
      const catSearch = `%${category.trim()}%`;
      conditions.push(Prisma.sql`c.name ILIKE ${catSearch}`);
    }

    // G. เงื่อนไข "ไม่รวมงานที่สมัครไปแล้ว"
    if (profileId) {
      applicationJoin = Prisma.sql`LEFT JOIN "Application" app ON jp.id = app."jobPostId" AND app."profileId" = ${profileId}`;
      conditions.push(Prisma.sql`app.id IS NULL`);
    }

    // --- (FIX) สร้าง Dynamic JOIN และ ORDER BY สำหรับ AI Score ---
    let aiJoin = Prisma.empty;
    let orderByClause = Prisma.sql`ORDER BY jp."postedAt" DESC`;

    if (profileId && profileUpdatedAt) {
      // ทำ Subquery เฉพาะกรณีที่มี Profile
      // Latest analysis per job (after profile update), not MAX(aiScore) across rows
      aiJoin = Prisma.sql`
        LEFT JOIN (
          SELECT DISTINCT ON ("jobPostId") "jobPostId", "aiScore"
          FROM "AiAnalysisResult"
          WHERE "profileId" = ${profileId}
            AND "createdAt" >= ${profileUpdatedAt}
          ORDER BY "jobPostId", "createdAt" DESC
        ) aar ON jp.id = aar."jobPostId"
      `;
      // หากมีการ JOIN แล้ว ให้ปรับ ORDER BY ให้เรียงตามคะแนนก่อน
      orderByClause = Prisma.sql`ORDER BY aar."aiScore" DESC NULLS LAST, jp."postedAt" DESC`;
    }

    // นำเงื่อนไขทั้งหมดมาประกอบรวมกันด้วย AND
    const whereClause = Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`;

    // 2. ค้นหา ID และเรียงลำดับ
    const sortedIdsResult = await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT jp.id
        FROM "JobPost" jp
        ${categoryJoin}
        ${locationJoin}
        ${employmentTypeJoin}
        ${applicationJoin}
        ${aiJoin}
        ${whereClause}
        ${orderByClause}
        LIMIT ${limit} OFFSET ${skip}
    `;

    const sortedIds = sortedIdsResult.map((row) => row.id);
    if (sortedIds.length === 0)
      return { data: [], meta: { total: 0, page, limit, totalPages: 0 } };

    // 3. Query นับจำนวนทั้งหมด (สำหรับ Pagination)
    const totalCountResult = await this.prisma.$queryRaw<{ count: bigint }[]>`
        SELECT COUNT(jp.id) as count
        FROM "JobPost" jp
        ${categoryJoin}
        ${locationJoin}
        ${employmentTypeJoin}
        ${applicationJoin}
        ${whereClause}
    `;
    const totalCount = Number(totalCountResult[0].count);

    // 4. ดึงข้อมูลเต็มด้วย findMany
    const rawJobs = await this.prisma.jobPost.findMany({
      where: {
        id: { in: sortedIds },
      },
      omit: {
        companyId: true,
        locationId: true,
        employmentTypeId: true,
        experienceLevelId: true,
      },
      include: {
        ...this.jobPostInclude,
        // (FIX) ดึงผล AI มาเฉพาะกรณีที่มีโปรไฟล์ และตั้งเงื่อนไข >= ให้ตรงกับ Raw Query
        aiAnalysisResults:
          profileId && profileUpdatedAt
            ? {
                where: {
                  profileId: profileId,
                  createdAt: { gte: profileUpdatedAt },
                },
                orderBy: { createdAt: 'desc' },
                take: 1,
              }
            : false,
      },
    });

    // 5. จัดเรียงข้อมูลกลับให้ตรงกับลำดับ ID
    const orderedJobs = sortedIds
      .map((id) => rawJobs.find((job) => job.id === id))
      .filter(Boolean);

    return {
      data: orderedJobs,
      meta: {
        total: totalCount,
        page,
        limit,
        totalPages: Math.ceil(totalCount / limit),
      },
    };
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
        select: {
          skill: {
            select: {
              name: true,
            },
          },
        },
      },
      ...(isOwnerCompany && {
        applications: {
          select: {
            id: true,
            profileId: true,
            profile: {
              select: {
                user: {
                  select: {
                    firstName: true,
                    lastName: true,
                    email: true,
                    phone: true,
                    profilePictureUrl: true,
                  },
                },
              },
            },
            status: true,
            appliedAt: true,
            aiAnalysisResult: {
              select: {
                aiScore: true,
                strengths: true,
                weaknesses: true,
                skillsAnalysis: true,
                experienceAnalysis: true,
                educationAnalysis: true,
                summary: true,
                resumeUrlUsed: true,
                snapshottedEducation: true,
                snapshottedExperience: true,
                snapshottedSkills: true,
              },
            },
          },
        },
      }),
    } as const;

    return {
      ...(await this.prisma.jobPost.findUnique({
        where: { id },
        include,
      })),
      isOwner: isOwnerCompany,
    };
  }

  async aiAnalyzeJobPost(userId: string, jobPostId: string) {
    const [profile, job] = await Promise.all([
      this.prisma.profile.findUnique({
        where: { userId },
        include: profileWithRelationsInclude,
      }),
      this.prisma.jobPost.findUnique({
        where: { id: jobPostId },
        include: jobWithRelationsInclude,
      }),
    ]);

    if (!profile || !job) {
      throw new NotFoundException('Profile or job post not found.');
    }

    try {
      return await this.aiService.analyzeJobMatching({
        profileId: profile.id,
        jobId: jobPostId,
        applicantSummary: this.generateProfileSummary(profile),
        jobDescription: this.formatJobForAI(job),
        skillWeight: job.skillWeight,
        educationWeight: job.educationWeight,
        experienceWeight: job.experienceWeight,
      });
    } catch (_) {
      throw new BadRequestException('AI analysis failed.');
    }
  }

  private generateProfileSummary(profile: ProfileWithRelations): string {
    const skills = profile.skills.map((s) => s.skill.name).join(', ');
    // ✅ ใช้ ?. (Optional Chaining) และ ?? (Null Coalescing) ร่วมกับการระบุ Type
    const categoryList =
      (profile.interestedCategories as { name: string }[]) ?? [];

    const categories = categoryList.map((c) => c.name).join(', ');

    const exps = profile.experiences
      .map((e) => {
        const year = e.startDate ? new Date(e.startDate).getFullYear() : 'N/A';
        return `- ${e.jobTitle} at ${e.companyName || 'Unknown Company'} (${year})`;
      })
      .join('\n');

    const edus = profile.educations
      .map(
        (e) =>
          `- ${e.degreeName} in ${e.fieldOfStudy || 'N/A'} at ${e.university}`,
      )
      .join('\n');

    return `
      Summary: ${profile.summary || 'N/A'}
      Interested Fields: ${categories}
      Skills: ${skills}
      Experience:
      ${exps}
      Education:
      ${edus}
    `.trim();
  }
  private formatJobForAI(job: JobWithRelations): string {
    const skills = job.skillRequirements.map((s) => s.skill.name).join(', ');

    return `
      Title: ${job.title}
      Category: ${job.category?.name || 'General'} 
      Company: ${job.company.name}
      Location: ${job.location?.city || 'N/A'}, ${job.location?.country || 'N/A'}
      Type: ${job.employmentType?.name || 'N/A'}
      Level: ${job.experienceLevel?.name || 'N/A'}
      Salary: ${job.salaryMin || 0} - ${job.salaryMax || 'Neg.'}
      
      Description: 
      ${job.description.substring(0, 600)}...

      Required Skills: ${skills}
      
      Weights: Skill=${job.skillWeight}, Exp=${job.experienceWeight}, Edu=${job.educationWeight}
    `.trim();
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
    return this.prisma.$transaction(
      async (tx) => {
        // 1️⃣ ฟังก์ชันเตรียม Resolve ข้อมูลการศึกษา
        const resolveEducationsPromise = async () => {
          if (dto.educationRequirements === undefined) return undefined;
          if (dto.educationRequirements.length === 0) return [];

          return Promise.all(
            dto.educationRequirements.map(async (edu) => {
              const degreeLevelId = await this.prisma.degreeLevel.findUnique({
                where: {
                  code: edu.degreeLevelCode,
                },
                select: { id: true },
              });

              if (!degreeLevelId) {
                throw new BadRequestException(
                  'Degree Level information must be specified by either id or name.',
                );
              }

              return {
                degreeLevelId: degreeLevelId.id,
                fieldOfStudy: edu.fieldOfStudy,
                isOptional: edu.isOptional ?? false,
              };
            }),
          );
        };

        // 2️⃣ ฟังก์ชันเตรียม Resolve ข้อมูลทักษะ (Skill)
        const resolveSkillsPromise = async () => {
          // หากไม่มีการส่งฟิลด์ทักษะมาเลย ให้คืนค่า undefined เพื่อจะได้ไม่ต้องไปลบ/สร้างใหม่
          if (dto.skills === undefined && dto.skillIds === undefined) {
            return undefined;
          }
          // เรียกใช้ฟังก์ชันเดิมของคุณ โดยทำงานขนานไปกับคิวรีอื่นๆ
          return this.resolveSkills(tx, dto);
        };

        /**
         * 🔥 PARALLEL LOOKUP RESOLUTION (ดึงข้อมูล/สร้างข้อมูลพื้นฐานพร้อมกัน)
         */
        const [
          locationId,
          employmentTypeId,
          experienceLevelId,
          categoryId,
          resolvedEducations, // 👈 ข้อมูล Education ที่ Resolve แล้ว
          skillIdsToUse, // 👈 ข้อมูล Skill ที่ Resolve แล้ว
        ] = await Promise.all([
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
          this.prisma.category
            .findUnique({
              where: { name: dto.category ?? undefined },
              select: { id: true },
            })
            .then((cat) => cat?.id ?? jobPost.categoryId),
          resolveEducationsPromise(), // 🏃 ทำงานพร้อมกัน
          resolveSkillsPromise(), // 🏃 ทำงานพร้อมกัน
        ]);

        if (!categoryId) {
          throw new BadRequestException(
            `Category "${dto.category}" not found and cannot be created automatically. Please choose an existing category.`,
          );
        }

        /**
         * 🔥 Skill Handling (ลบของเดิม สร้างของใหม่)
         */
        if (skillIdsToUse !== undefined) {
          await tx.jobRequirement.deleteMany({
            where: { jobPostId: id },
          });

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
         * 🔥 Education Handling (ลบของเดิม สร้างของใหม่)
         */
        if (resolvedEducations !== undefined) {
          await tx.jobEducationRequirement.deleteMany({
            where: { jobPostId: id },
          });

          if (resolvedEducations.length > 0) {
            await tx.jobEducationRequirement.createMany({
              data: resolvedEducations.map((edu) => ({
                jobPostId: id,
                degreeLevelId: edu.degreeLevelId,
                fieldOfStudy: edu.fieldOfStudy,
                isOptional: edu.isOptional,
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
      },
      {
        maxWait: 5000, // เวลาสูงสุดที่ยอมรอเพื่อขอ Connection จาก Database (default: 2000ms)
        timeout: 15000, // เวลาสูงสุดที่ยอมให้ Transaction นี้ทำงานจนเสร็จ (default: 5000ms)
      },
    );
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
