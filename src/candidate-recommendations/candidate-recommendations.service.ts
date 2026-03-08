import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AiService } from 'src/ai/ai.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { SnapshotsService } from 'src/snapshots/snapshots.service';
import { SchemaProperty } from 'src/types/geminiSchema';
import { CandidateAiResponse } from './dto/candidate-ai-response.dto';
import { CandidateDataDto } from './dto/candidate-data.dto';
import { CreateAiAnalysisResultDto } from 'src/ai-analysis-results/dto/create-ai-analysis-result.dto';

@Injectable()
export class CandidateRecommendationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
    private readonly snapshotsService: SnapshotsService,
  ) {}

  async recommendCandidateForJobPost(userId: string, jobId: string) {
    const [userCompany, job] = await Promise.all([
      this.prisma.company.findFirst({
        where: {
          members: {
            some: {
              id: userId,
            },
          },
        },
        select: {
          id: true,
          name: true,
        },
      }),
      this.prisma.jobPost.findUnique({
        where: { id: jobId },
        select: {
          title: true,
          description: true,
          companyId: true,
          skillWeight: true,
          educationWeight: true,
          experienceWeight: true,
          employmentType: {
            select: {
              name: true,
            },
          },
          experienceLevel: {
            select: {
              name: true,
            },
          },
          category: {
            select: {
              id: true,
              name: true,
            },
          },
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
                  name: true,
                },
              },
            },
          },
        },
      }),
    ]);

    if (!userCompany) {
      throw new Error('User is not a member of any company.');
    }
    if (!job) {
      throw new Error('Job not found.');
    }
    if (job.companyId != userCompany.id) {
      throw new Error('User is not a member of the company that owns the job.');
    }

    const prompt = `Calculate a Match Score for the job "${job.title}" for the company "${userCompany.name}" and the following candidate profiles.
    ==================== Job Description ====================
    Job Description: ${job.description}
    Required Skills: ${job.skillRequirements.map((s) => s.skill.name).join(', ')}
    Required Education: ${job.educationRequirements
      .map((r) => `${r.degreeLevel.name} in ${r.fieldOfStudy}`)
      .join(', ')}
    ${job.employmentType && `Required Employment Type: ${job.employmentType.name}`}
    ${job.experienceLevel && `Required Experience Level: ${job.experienceLevel.name}`}
    Category: ${job.category.name}
    Weights: Skill=${job.skillWeight}, Exp=${job.experienceWeight}, Edu=${job.educationWeight}
    ==================== Candidate Profiles ====================
    `;

    // * find candidate that are interested in the job category & have resume & not applied to the job
    const candidate: CandidateDataDto[] = await this.prisma.profile.findMany({
      where: {
        isSearchable: true,
        interestedCategories: {
          some: {
            id: job.category.id,
          },
        },
        resumeUrl: {
          not: null,
          notIn: [''],
        },
        applications: {
          none: {
            jobPostId: jobId,
          },
        },
      },
      select: {
        id: true,
        summary: true,
        resumeText: true,
        resumeUrl: true,
        experiences: {
          select: {
            jobTitle: true,
            companyName: true,
            summary: true,
            descriptions: true,
          },
        },
        educations: {
          select: {
            university: true,
            fieldOfStudy: true,
            degreeName: true,
            degreeLevel: {
              select: {
                name: true,
              },
            },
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
      },
    });

    // * find existing results that use old resume
    const existingResults = await this.prisma.aiAnalysisResult.findMany({
      where: {
        jobPostId: jobId,
        resumeUrlUsed: {
          // ? TODO: consider filter by other method (ex. last update datetime)
          in: candidate.map((c) => c.resumeUrl!),
        },
      },
    });

    const existingSet = new Set(existingResults.map((r) => r.resumeUrlUsed));

    const candidateWithoutExistResult = candidate.filter(
      (c) => !existingSet.has(c.resumeUrl),
    );

    const responseSchema: SchemaProperty = {
      type: 'array',
      description: 'List of candidate matching results',
      items: {
        type: 'object',
        properties: {
          profileId: {
            type: 'string',
            description: 'Unique identifier for the candidate profile',
            enum: [],
          },
          reasonForPoints: {
            type: 'array',
            description:
              'List of reasons for each point increase or point reduction. max score is 100. calculate with skill weight, exp weight, edu weight',
            items: {
              type: 'object',
              description:
                'Value and reason for point increase or point reduction',
              properties: {
                pointValue: {
                  type: 'number',
                  description:
                    'Point value that was increased or reduced (positive or negative)',
                },
                reason: {
                  type: 'string',
                  description: 'Reason for point increase or point reduction',
                },
              },
            },
          },
          strengths: {
            type: 'array',
            description: 'List of strengths',
            items: {
              type: 'string',
            },
          },
          weaknesses: {
            type: 'array',
            description: 'List of areas for improvement',
            items: {
              type: 'string',
            },
          },
          summary: {
            type: 'string',
            description: 'Analysis summary',
          },
        },
        required: [
          'profileId',
          'reasonForPoints',
          'strengths',
          'weaknesses',
          'summary',
        ],
      },
    };

    const batches = this.chunkArray(candidateWithoutExistResult, 4);
    const batchPromises = batches.map((batch) => {
      const profiles = batch
        .map((c) => this.generateProfileSummary(c))
        .join('\n');
      const fullPrompt = `${prompt}${profiles}`;
      if (
        responseSchema.type === 'array' &&
        responseSchema.items.type === 'object' &&
        responseSchema.items.properties.profileId.type == 'string'
      ) {
        responseSchema.items.properties.profileId.enum = batch.map((c) => c.id);
      }
      return this.aiService.askAi(fullPrompt, responseSchema);
    });

    const batchResults = (await Promise.all(
      batchPromises,
    )) as CandidateAiResponse[][];
    const finalResult: CandidateAiResponse[] = batchResults
      .flat()
      .map((res) => ({
        ...res,
        aiScore: res.reasonForPoints.reduce(
          (acc, curr) => acc + curr.pointValue,
          0,
        ),
      }));

    const profiles = await this.prisma.profile.findMany({
      where: {
        id: {
          in: finalResult.map((res) => res.profileId),
        },
      },
      include: {
        experiences: true,
        educations: {
          include: {
            degreeLevel: {
              select: {
                name: true,
              },
            },
          },
        },
        skills: {
          include: {
            skill: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    const profileIdMap = new Map<
      string,
      Prisma.ProfileGetPayload<{
        include: {
          experiences: true;
          educations: {
            include: {
              degreeLevel: {
                select: {
                  name: true;
                };
              };
            };
          };
          skills: {
            include: {
              skill: {
                select: {
                  name: true;
                };
              };
            };
          };
        };
      }>
    >(profiles.map((p) => [p.id, p]));

    const data: CreateAiAnalysisResultDto[] = finalResult.map((res) => {
      return {
        aiScore: res.aiScore,
        strengths: res.strengths,
        weaknesses: res.weaknesses,
        reasonForPoints: res.reasonForPoints,
        summary: res.summary,
        modelVersion: this.aiService.getModel(),
        resumeTextUsed: profileIdMap.get(res.profileId)!.resumeText!,
        resumeUrlUsed: profileIdMap.get(res.profileId)!.resumeUrl!,
        snapshottedEducation: JSON.stringify(
          this.snapshotsService.createEducationSnapshotted(
            profileIdMap.get(res.profileId)!.educations,
          ),
        ),
        snapshottedExperience: JSON.stringify(
          this.snapshotsService.createExperienceSnapshotted(
            profileIdMap.get(res.profileId)!.experiences,
          ),
        ),
        snapshottedSkills: this.snapshotsService.createSkillsSnapshotted(
          profileIdMap.get(res.profileId)!.skills,
        ),
        profileId: res.profileId,
        jobPostId: jobId,
        triggeredByUserId: userId,
      };
    });

    await this.prisma.aiAnalysisResult.createMany({
      data,
      skipDuplicates: true,
    });

    const finalToReturn = [...existingResults, ...finalResult];

    const candidates = await this.prisma.profile.findMany({
      where: {
        id: {
          in: finalToReturn.map((res) => res.profileId),
        },
      },
      include: {
        user: {
          select: {
            email: true,
            profilePictureUrl: true,
            firstName: true,
            lastName: true,
            phone: true,
            role: true,
          },
        },
        experiences: true,
        educations: {
          include: {
            degreeLevel: {
              select: {
                name: true,
              },
            },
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
        aiAnalysisResults: {
          where: {
            jobPostId: jobId,
          },
          select: {
            aiScore: true,
            strengths: true,
            weaknesses: true,
            reasonForPoints: true,
            summary: true,
            resumeTextUsed: true,
            resumeUrlUsed: true,
            snapshottedEducation: true,
            snapshottedExperience: true,
            snapshottedSkills: true,
          },
        },
        interestedCategories: {
          select: {
            name: true, // ดึง name มาด้วยเผื่อใช้ใน summary
          },
        },
      },
    });

    // TODO: if everything in finished, return something
    return candidates.sort((a, b) => {
      const bScore =
        b.aiAnalysisResults.length > 0 ? b.aiAnalysisResults[0].aiScore : 0;
      const aScore =
        a.aiAnalysisResults.length > 0 ? b.aiAnalysisResults[0].aiScore : 0;
      return bScore - aScore;
    });

    // return this.aiService.generateText(prompt);
  }

  private chunkArray<T>(array: T[], size: number): T[][] {
    const result: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      result.push(array.slice(i, i + size));
    }
    return result;
  }

  private generateProfileSummary(profile: CandidateDataDto) {
    const skills = profile.skills.map((s) => s.skill.name).join(', ');
    const exps = profile.experiences
      .map((e) => `- ${e.jobTitle} at ${e.companyName || 'Unknown Company'}`)
      .join('\n');
    const edus = profile.educations
      .map(
        (e) =>
          `- ${e.degreeName} in ${e.fieldOfStudy || 'N/A'} at ${e.university}`,
      )
      .join('\n');
    return `{
      Profile: {
        Profile id: ${profile.id},
        Description: {
          Summary: ${profile.summary || 'N/A'},
          Skills: ${skills},
          Experience:
          ${exps},
          Education:
          ${edus},
        }
      }
    },`;
  }
}
