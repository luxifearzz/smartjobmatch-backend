import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { AiService } from 'src/ai/ai.service';
import { CreateApplicationDto } from './dto/create-application.dto';
import { FindAllApplicationsDto } from './dto/find-all-applications.dto';

type ProfileWithRelations = Prisma.ProfileGetPayload<{
  include: {
    user: true;
    experiences: true;
    educations: {
      include: {
        degreeLevel: true;
      };
    };
    skills: {
      include: {
        skill: true;
      };
    };
  };
}>;

type JobPostWithRelations = Prisma.JobPostGetPayload<{
  include: {
    skillRequirements: {
      include: {
        skill: true;
      };
    };
    company: true;
    location: true;
    category: true;
    employmentType: true;
    experienceLevel: true;
  };
}>;

@Injectable()
export class ApplicationsService {
  constructor(
    private prisma: PrismaService,
    private aiService: AiService,
  ) {}

  /**
   * Create an application for a job post
   * This will:
   * 1. Verify the user has a profile
   * 2. Verify the job post exists
   * 3. Check if application already exists
   * 4. Create AI analysis result
   * 5. Create the application
   */
  async create(userId: string, createApplicationDto: CreateApplicationDto) {
    const { jobPostId } = createApplicationDto;

    // IMPORTANT: Do NOT run the AI call inside an interactive transaction.
    // Prisma interactive transactions default to 5s timeout, while AI can take longer.

    const [profile, jobPost] = await Promise.all([
      this.prisma.profile.findUnique({
        where: { userId },
        include: {
          experiences: true,
          educations: {
            include: { degreeLevel: true },
          },
          skills: {
            include: { skill: true },
          },
          user: true,
        },
      }),
      this.prisma.jobPost.findUnique({
        where: { id: jobPostId },
        include: {
          skillRequirements: {
            include: { skill: true },
          },
          company: true,
          location: true,
          category: true,
          employmentType: true,
          experienceLevel: true,
        },
      }),
    ]);

    if (!profile) {
      throw new NotFoundException(
        'Profile not found. Please create a profile first.',
      );
    }

    if (!jobPost) {
      throw new NotFoundException('Job post not found.');
    }

    if (!jobPost.isActive) {
      throw new BadRequestException('This job post is no longer active.');
    }

    // 2) Fast pre-check (still possible race, but gives better UX)
    const existingApplication = await this.prisma.application.findUnique({
      where: {
        profileId_jobPostId: {
          profileId: profile.id,
          jobPostId: jobPost.id,
        },
      },
      select: { id: true },
    });

    if (existingApplication) {
      throw new BadRequestException(
        'You have already applied for this job post.',
      );
    }

    // 3) AI analysis (slow) — outside DB transaction
    const applicantSummary = this.buildApplicantSummary(profile);
    const jobDescription = this.buildJobDescription(jobPost);

    const aiAnalysis = await this.aiService.analyzeJobMatching({
      profileId: profile.id,
      jobId: jobPost.id,
      applicantSummary,
      jobDescription,
      skillWeight: jobPost.skillWeight,
      educationWeight: jobPost.educationWeight,
      experienceWeight: jobPost.experienceWeight,
    });

    // 5) Atomic DB write (short) — nested create to keep it consistent
    try {
      return await this.prisma.application.create({
        data: {
          status: 'PENDING',
          profile: { connect: { id: profile.id } },
          jobPost: { connect: { id: jobPost.id } },
          aiAnalysisResult: {
            connect: { id: aiAnalysis.aiAnalysisResultId },
          },
        },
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
          jobPost: {
            include: {
              company: true,
            },
          },
          aiAnalysisResult: true,
        },
      });
    } catch (err: unknown) {
      // Handle unique constraint race: @@unique([profileId, jobPostId])
      if (err instanceof Prisma.PrismaClientKnownRequestError) {
        if (err.code === 'P2002') {
          throw new BadRequestException(
            'You have already applied for this job post.',
          );
        }
      }
      throw err;
    }
  }

  /**
   * Get all applications for a user
   */
  // backend: application.service.ts
  async getMyApplications(userId: string, queryDto: FindAllApplicationsDto) {
    const { query, page = 1, limit = 10 } = queryDto;
    const tokens = query?.toLowerCase().split(' ').filter(Boolean);

    const skip = (page - 1) * limit;

    const profile = await this.prisma.profile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException('Profile not found.');
    }

    // ใช้ $transaction เพื่อหาจำนวนทั้งหมดและดึงข้อมูลแบบแบ่งหน้า
    const [total, data] = await this.prisma.$transaction([
      this.prisma.application.count({
        where: { profileId: profile.id },
      }),
      this.prisma.application.findMany({
        where: {
          profileId: profile.id,
          jobPost: {
            ...(tokens &&
              tokens.length > 0 && {
                OR: [
                  ...tokens.map(
                    (token): Prisma.JobPostWhereInput => ({
                      title: {
                        contains: token,
                        mode: Prisma.QueryMode.insensitive,
                      },
                    }),
                  ),
                  {
                    category: {
                      keywords: {
                        hasSome: tokens,
                      },
                    },
                  } as Prisma.JobPostWhereInput,
                ],
              }),
          },
        },
        skip, // ข้ามข้อมูลตามหน้า
        take: limit, // จำกัดจำนวน
        include: {
          jobPost: {
            include: {
              company: true,
              location: true,
              category: true,
              employmentType: true,
              experienceLevel: true,
            },
          },
          aiAnalysisResult: true,
        },
        orderBy: { appliedAt: 'desc' },
      }),
    ]);

    // คืนค่ารูปแบบเดียวกับ findAll
    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Build applicant summary for AI analysis
   */
  private buildApplicantSummary(profile: ProfileWithRelations): string {
    const parts: string[] = [];

    if (profile.summary) {
      parts.push(`Summary: ${profile.summary}`);
    }

    if (profile.experiences && profile.experiences.length > 0) {
      parts.push(
        `Experiences: ${profile.experiences
          .map(
            (exp) =>
              `${exp.jobTitle} at ${exp.companyName || 'Unknown'}${
                exp.descriptions ? ` - ${exp.descriptions.join(', ')}` : ''
              }`,
          )
          .join('; ')}`,
      );
    }

    if (profile.educations && profile.educations.length > 0) {
      parts.push(
        `Education: ${profile.educations
          .map(
            (edu) =>
              `${edu.degreeName} in ${edu.fieldOfStudy || 'N/A'} from ${
                edu.university
              }${edu.graduationYear ? ` (${edu.graduationYear})` : ''}`,
          )
          .join('; ')}`,
      );
    }

    if (profile.skills && profile.skills.length > 0) {
      parts.push(
        `Skills: ${profile.skills.map((ps) => ps.skill.name).join(', ')}`,
      );
    }

    return parts.join('\n\n');
  }

  /**
   * Build job description for AI analysis
   */
  private buildJobDescription(jobPost: JobPostWithRelations): string {
    const parts: string[] = [];

    parts.push(`Title: ${jobPost.title}`);
    parts.push(`Description: ${jobPost.description}`);

    if (jobPost.category) {
      parts.push(`Category: ${jobPost.category.name}`);
    }

    if (jobPost.employmentType) {
      parts.push(`Employment Type: ${jobPost.employmentType.name}`);
    }

    if (jobPost.experienceLevel) {
      parts.push(`Experience Level: ${jobPost.experienceLevel.name}`);
    }

    if (jobPost.location) {
      const locationParts = [
        jobPost.location.city,
        jobPost.location.province,
        jobPost.location.country,
      ].filter(Boolean);
      parts.push(`Location: ${locationParts.join(', ')}`);
    }

    if (jobPost.skillRequirements && jobPost.skillRequirements.length > 0) {
      parts.push(
        `Required Skills: ${jobPost.skillRequirements
          .map((sr) => sr.skill.name)
          .join(', ')}`,
      );
    }

    if (jobPost.salaryMin && jobPost.salaryMax) {
      parts.push(
        `Salary: ${jobPost.salaryMin} - ${jobPost.salaryMax} ${
          jobPost.currency || ''
        }`,
      );
    }

    // Include weight distribution so AI can use it in matching
    parts.push(
      `Weight Distribution (must total 100%): Skills=${jobPost.skillWeight}%, Education=${jobPost.educationWeight}%, Experience=${jobPost.experienceWeight}%`,
    );

    return parts.join('\n');
  }
}
