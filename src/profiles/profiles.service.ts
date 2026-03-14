import { Injectable, NotFoundException } from '@nestjs/common';
import { ResumeDto } from 'src/ai/dto/resume.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class ProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly profileInclude = {
    interestedCategories: {
      omit: {
        keywords: true,
      },
    },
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
      select: {
        skill: {
          select: {
            name: true,
          },
        },
      },
    },
  } as const;

  async createEmpty(userId: string) {
    return this.prisma.profile.create({
      data: { userId },
    });
  }

  async getThisUserProfile(userId: string) {
    try {
      return this.prisma.profile.findUnique({
        where: { userId },
      });
    } catch (_) {
      return null;
    }
  }

  async uploadResumeOnly(
    userId: string,
    resumeUrl: string,
    resumeOriginalName: string,
  ) {
    try {
      return this.prisma.profile.update({
        where: { userId },
        data: {
          resumeUrl,
          resumeFileName: resumeOriginalName,
          resumeUploadDate: new Date(),
          isResumeAnalyzed: false,
        },
      });
    } catch (_) {
      throw new NotFoundException('Profile not found.');
    }
  }

  /**
   * Create or update a profile for an applicant user.
   * Uses `userId` as the unique key (1 user = 1 profile).
   */
  async create(
    userId: string,
    resumeUrl: string,
    resumeFileName: string,
    filePath: string,
    resumeText: string,
    resumeDto: ResumeDto,
  ) {
    const {
      firstName,
      lastName,
      phone,
      summary,
      interestedCategories,
      experiences,
      educations,
      skills,
      softSkills,
    } = resumeDto;

    const parseDate = (value?: string | Date | null) => {
      if (!value) return undefined;
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? undefined : date;
    };

    return this.prisma.$transaction(async (tx) => {
      const [_, profile] = await Promise.all([
        tx.user.update({
          where: { id: userId },
          data: { firstName, lastName, phone },
        }),
        tx.profile.upsert({
          where: { userId },
          create: {
            resumeUrl,
            resumeFileName,
            resumeUploadDate: new Date(),
            resumeFilePath: filePath,
            resumeText,
            summary,
            userId,
            interestedCategories: interestedCategories?.length
              ? {
                  connect: interestedCategories.map((name) => ({
                    name,
                  })),
                }
              : undefined,
            softSkills,
          },
          update: {
            resumeUrl,
            resumeFileName,
            resumeUploadDate: new Date(),
            resumeText,
            summary,
            interestedCategories: {
              set: interestedCategories?.length
                ? interestedCategories.map((name) => ({
                    name,
                  }))
                : [],
            },
            softSkills,
          },
        }),
      ]);

      // Delete old related records before creating new ones
      const deleteOperations: Promise<unknown>[] = [
        tx.experience.deleteMany({
          where: { profileId: profile.id },
        }),
        tx.education.deleteMany({
          where: { profileId: profile.id },
        }),
        tx.profileSkill.deleteMany({
          where: { profileId: profile.id },
        }),
      ];

      await Promise.all(deleteOperations);

      // Prepare parallel operations for creating new experiences, educations, and skills
      const createOperations: Promise<unknown>[] = [];

      // Create experiences (if any)
      if (experiences && experiences.length > 0) {
        const sanitizedExperiences = experiences
          .filter((exp) => !!exp.jobTitle) // jobTitle is required in schema
          .map((exp) => ({
            jobTitle: exp.jobTitle,
            companyName: exp.companyName,
            summary: exp.summary,
            descriptions: exp.descriptions,
            startDate: parseDate(exp.startDateString),
            endDate: parseDate(exp.endDateString),
            profileId: profile.id,
          }));

        if (sanitizedExperiences.length > 0) {
          createOperations.push(
            tx.experience.createMany({
              data: sanitizedExperiences,
            }),
          );
        }
      }

      // Create educations (if any)
      if (educations && educations.length > 0) {
        createOperations.push(
          Promise.all(
            educations.map(async (edu) => {
              // Create education with the degree level ID
              return tx.education.create({
                data: {
                  university: edu.university,
                  fieldOfStudy: edu.fieldOfStudy,
                  startMonth: edu.startMonth,
                  startYear: edu.startYear,
                  graduationMonth: edu.graduationMonth,
                  graduationYear: edu.graduationYear,
                  degreeName: edu.degreeName,
                  gpa: edu.gpa,
                  profile: {
                    connect: {
                      id: profile.id,
                    },
                  },
                  degreeLevel: {
                    connect: {
                      code: edu.degreeLevelCode,
                    },
                  },
                },
              });
            }),
          ),
        );
      }

      // Process skills in parallel (if any)
      if (skills && skills.length > 0) {
        createOperations.push(
          Promise.all(
            skills.map(async (skillName) => {
              // Find or create skill
              const skill = await tx.skill.upsert({
                where: { name: skillName },
                create: { name: skillName },
                update: {},
              });

              // Link skill to profile
              return tx.profileSkill.create({
                data: {
                  profileId: profile.id,
                  skillId: skill.id,
                },
              });
            }),
          ),
        );
      }

      // Wait for all create operations to complete
      await Promise.all(createOperations);

      // Return profile with all relations
      return tx.profile.findUnique({
        where: { id: profile.id },
        include: this.profileInclude,
      });
    });
  }

  // TODO: update profile info here
  async update(userId: string, updateProfileDto: UpdateProfileDto) {
    try {
      return await this.prisma.profile.update({
        where: { userId },
        data: {
          summary: updateProfileDto.summary,
          interestedCategories: updateProfileDto.interestedCategories?.length
            ? {
                connect: updateProfileDto.interestedCategories.map((name) => ({
                  name,
                })),
              }
            : undefined,
          user: {
            update: {
              profilePictureUrl: updateProfileDto.profilePictureUrl,
              firstName: updateProfileDto.firstName,
              lastName: updateProfileDto.lastName,
              phone: updateProfileDto.phone,
            },
          },
        },
        include: this.profileInclude,
      });
    } catch (_) {
      throw new NotFoundException('Profile not found.');
    }
  }

  async setIsSearchable(
    userId: string,
    profileId: string,
    isSearchable: boolean,
  ) {
    try {
      console.log(isSearchable);
      const profile = await this.prisma.profile.update({
        where: { id: profileId, userId },
        data: { isSearchable },
        include: this.profileInclude,
      });
      return profile;
    } catch (_) {
      throw new NotFoundException("Profile for this 'userId' not found.");
    }
  }

  findAll() {
    return this.prisma.profile.findMany({
      include: this.profileInclude,
    });
  }

  async findMy(userId: string): Promise<any> {
    const profile = await this.prisma.profile.findFirst({
      where: { userId },
      include: this.profileInclude,
    });

    if (!profile) {
      throw new NotFoundException('Profile not found.');
    }

    return profile;
  }

  async findOne(profileId: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { id: profileId },
      include: this.profileInclude,
    });

    if (!profile) {
      throw new NotFoundException('Profile not found.');
    }

    return profile;
  }

  async findByUserId(userId: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      include: this.profileInclude,
    });

    if (!profile) {
      throw new NotFoundException('Profile not found.');
    }

    return profile;
  }

  async remove(profileId: string) {
    try {
      return await this.prisma.profile.delete({
        where: { id: profileId },
      });
    } catch (_) {
      throw new NotFoundException('Profile not found.');
    }
  }
}
