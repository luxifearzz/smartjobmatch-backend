import { GenerateContentResponse, GoogleGenAI } from '@google/genai';
import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from 'src/prisma/prisma.service';
import { ResponseObjectSchema, SchemaProperty } from 'src/types/geminiSchema';
import { PdfService } from '../pdf/pdf.service';
import { AnalyzeJobMatchingDto } from './dto/analyze-job-matching.dto';
import { AnalyzeResultDto } from './dto/analyze-result.dto';
import ExtractResumeInfoDto from './dto/extract-resume-info.dto';
import { ResumeDto } from './dto/resume.dto';
import { CategoriesService } from 'src/categories/categories.service';
import { AiAnalysisResultsService } from 'src/ai-analysis-results/ai-analysis-results.service';
import { CreateAiAnalysisResultDto } from 'src/ai-analysis-results/dto/create-ai-analysis-result.dto';
import { AiAnalysisResult, Month } from '@prisma/client';

@Injectable()
export class AiService implements OnModuleInit {
  private client!: GoogleGenAI;
  private model: string = 'gemini-2.5-flash';

  getModel() {
    return this.model;
  }

  constructor(
    private readonly pdfService: PdfService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly categoriesService: CategoriesService,
    private readonly aiAnalysisResultsService: AiAnalysisResultsService,
  ) {}

  onModuleInit() {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');

    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not defined');
    }

    this.client = new GoogleGenAI({
      apiKey,
    });
  }

  /**
   * Extract text from file buffer (delegates to PdfService)
   */
  async extractTextFromFile(fileBuffer: Buffer): Promise<string> {
    return this.pdfService.extractTextFromFile(fileBuffer);
  }

  /**
   * Core function for sending prompts and receiving JSON responses
   */
  async askAi(prompt: string, responseSchema: SchemaProperty): Promise<any> {
    try {
      const response: GenerateContentResponse =
        await this.client.models.generateContent({
          model: this.model,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: {
            temperature: 0.1,
            responseMimeType: 'application/json',
            responseSchema: responseSchema,
          },
        });

      const responseText: string = response.text?.trim() ?? '';
      return JSON.parse(responseText);

      // return responseText;
    } catch (error) {
      console.error('AI Service Error:', error);
      throw new InternalServerErrorException(
        'An error occurred while processing with artificial intelligence',
      );
    }
  }

  // --- SmartJobMatch System Use Cases ---
  /**
   * UC6: Extract information from resume (Resume Extraction)
   */
  async extractResumeInfo(
    extractResumeInfoDto: ExtractResumeInfoDto,
  ): Promise<ResumeDto> {
    const prompt = `
      Extract information from the following resume and convert it to JSON according to the specified structure.
      
      Information to extract:
      1. Personal information (User table): First name, last name, phone number
      2. Profile summary (Profile table): Summary of experience and key skills
      3. Work experience (Experience table): Job title, company, summary, descriptions(array of strings), start date, end date (if available). not include personal project
      4. Education (Education table): University, field of study, start month, start year, graduation month, graduation year, degree level code enum(['BACHELOR', 'MASTER', 'DOCTORATE', 'PRIMARY', 'SECONDARY']), degree name (e.g., Bachelor's of Science), gpa(if available).
      5. Skills: List all hard skills found (e.g., Programming, Data Science, Marketing)
      6. Soft Skills: List all soft skills found (e.g., Communication, Leadership, Problem Solving)
      7. Interested Categories: Suggest relevant job categories for this applicant based on the resume content as array of strings
      
      Notes:
      - For dates: Use ISO 8601 format (YYYY-MM-DD). If date is not found, use null
      - For degree level: Use the degree name as specified in the resume
      - For skills: Only include skills that are useful for job applications (e.g., programming languages, foreign languages, technical skills, soft skills)
      - For summary: Write a brief summary about experience, key skills, and applicant's strengths (maximum 500 words)
      
      Resume text:
      ${extractResumeInfoDto.rawText}
    `;

    const [categoryListObj, DEGREE_LEVEL_CODE_OBJ] = await Promise.all([
      this.categoriesService.findAll(),
      this.prisma.degreeLevel.findMany({ select: { code: true } }),
    ]);

    const categoryList = categoryListObj.map((c) => c.name);
    const DEGREE_LEVEL_CODE = DEGREE_LEVEL_CODE_OBJ.map((c) => c.code);

    // Google's API supports full JSON Schema with nested objects/arrays
    // Using 'any' type assertion to support nested schema structure
    const responseSchema: ResponseObjectSchema = {
      type: 'object',
      properties: {
        // User table fields
        firstName: {
          type: 'string',
          description: 'First name of the applicant',
        },
        lastName: {
          type: 'string',
          description: 'Last name of the applicant',
        },
        phone: {
          type: 'string',
          description: 'Contact phone number (if available)',
        },
        // Profile table fields
        summary: {
          type: 'string',
          description:
            'Profile summary including key capabilities and important experience (maximum 500 words)',
        },
        interestedCategories: {
          type: 'array',
          description: `This user's interest category array (e.g., ${categoryList.join(', ')})`,
          items: {
            type: 'string',
            enum: categoryList,
          },
        },
        // Experience array
        experiences: {
          type: 'array',
          description: 'List of work experience. not include personal project.',
          items: {
            type: 'object',
            properties: {
              jobTitle: {
                type: 'string',
                description: 'Job title',
              },
              companyName: {
                type: 'string',
                description: 'Company name',
              },
              summary: {
                type: 'string',
                description:
                  'Job short description, responsibilities, and key achievements',
              },
              descriptions: {
                type: 'array',
                description: 'List of job descriptions',
                items: {
                  type: 'string',
                },
              },
              startDate: {
                type: 'string',
                description:
                  'Start date (ISO 8601 format: YYYY-MM-DD). Use null if not found',
              },
              endDate: {
                type: 'string',
                description:
                  'End date (ISO 8601 format: YYYY-MM-DD). Use null if current job or not found',
              },
            },
            required: ['jobTitle'],
          },
        },
        // Education array
        educations: {
          type: 'array',
          description: 'List of education history',
          items: {
            type: 'object',
            properties: {
              university: {
                type: 'string',
                description: 'University or educational institution name',
              },
              fieldOfStudy: {
                type: 'string',
                description: 'Field of study (e.g., Computer Science)',
              },
              startMonth: {
                type: 'string',
                description: 'Education start month',
                enum: [...Object.values(Month), 'null'],
              },
              startYear: {
                type: 'number',
                description: 'Start year (CE)',
              },
              graduationMonth: {
                type: 'string',
                description: 'Graduation month',
                enum: [...Object.values(Month)],
              },
              graduationYear: {
                type: 'number',
                description: 'Graduation year (CE)',
              },
              degreeLevelCode: {
                type: 'string',
                description:
                  'Degree level as code enum (e.g., "BACHELOR", "MASTER", "DOCTORATE", "PRIMARY", "SECONDARY")',
                enum: DEGREE_LEVEL_CODE,
              },
              degreeName: {
                type: 'string',
                description:
                  'Degree Name (e.g., "Bachelor\'s of Science", "Master of Business Administration"',
              },
              gpa: {
                type: 'number',
                description: 'GPA',
              },
            },
            required: ['university', 'fieldOfStudy', 'degreeLevelCode'],
          },
        },
        // Skills array
        skills: {
          type: 'array',
          description:
            'List of all hard skills (e.g., programming languages, frameworks, databases, etc.)',
          items: {
            type: 'string',
            description: 'Hard skill name',
          },
        },
        softSkills: {
          type: 'array',
          description:
            'List of all soft skills (e.g., communication, leadership, teamwork, etc.)',
          items: {
            type: 'string',
            description: 'Soft skill name',
          },
        },
      },
      required: [
        'firstName',
        'lastName',
        'summary',
        'experiences',
        'educations',
        'skills',
        'softSkills',
        'interestedCategories',
      ],
    };

    return (await this.askAi(prompt, responseSchema)) as ResumeDto;
  }

  private async findAnalysisResultExist(
    resumeUrlUsed: string,
    jobId: string,
  ): Promise<AiAnalysisResult | undefined> {
    const aiAnalysisResult = await this.prisma.aiAnalysisResult.findFirst({
      where: {
        resumeUrlUsed: resumeUrlUsed,
        jobPostId: jobId,
      },
    });
    return aiAnalysisResult || undefined;
  }

  /**
   * UC7 & UC19: Analyze matching score (Matching Analysis)
   */
  async analyzeJobMatching(
    analyzeJobMatchingDto: AnalyzeJobMatchingDto,
  ): Promise<AnalyzeResultDto> {
    const profile = await this.prisma.profile.findUnique({
      where: { id: analyzeJobMatchingDto.profileId },
    });
    if (!profile) throw new NotFoundException('Profile not found.');
    if (!profile.resumeUrl) throw new NotFoundException('Resume not found.');

    const existedAnalysisResult = await this.findAnalysisResultExist(
      profile.resumeUrl,
      analyzeJobMatchingDto.jobId,
    );

    if (existedAnalysisResult)
      return {
        aiAnalysisResultId: existedAnalysisResult.id,
        jobId: analyzeJobMatchingDto.jobId,
        profileId: analyzeJobMatchingDto.profileId,
        aiScore: existedAnalysisResult.aiScore,
        strengths: [],
        weaknesses: [],
        reasonForPoints: [],
        summary: existedAnalysisResult.summary,
      };

    const prompt = `
      Analyze the suitability between the "applicant" and the "job position".

      IMPORTANT: Use the following weight distribution when computing the final aiScore (0-100):
      - Skills weight: ${analyzeJobMatchingDto.skillWeight}%
      - Education weight: ${analyzeJobMatchingDto.educationWeight}%
      - Experience weight: ${analyzeJobMatchingDto.experienceWeight}%

      The three weights always sum to 100. Skills, education, and experience
      should influence the score proportionally to these weights.

      Applicant profile (already preprocessed text summary):
      ${analyzeJobMatchingDto.applicantSummary}

      Job details (already preprocessed text summary, including required skills and weights):
      ${analyzeJobMatchingDto.jobDescription}
      
      Return JSON with the following fields:
      - aiScore (0-100) // already respecting the given weights
      - strengths (array of strengths)
      - weaknesses (array of areas for improvement)
      - reasonForPoints (array of reasons for each points given or deducted)
      - summary (analysis summary)
    `;

    const responseSchema: ResponseObjectSchema = {
      type: 'object',
      properties: {
        aiScore: {
          type: 'number',
          description:
            'Matching score (0-100), weighted by skills/education/experience',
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
        reasonForPoints: {
          type: 'array',
          description:
            'List of reasons for each points given or deducted. must sum up to aiScore',
          items: {
            type: 'object',
            description: 'Reason for points',
            properties: {
              pointValue: {
                type: 'number',
                description: 'Points given or deducted.',
              },
              reason: {
                type: 'string',
                description: 'Reason for points given or deducted.',
              },
            },
          },
        },
        summary: {
          type: 'string',
          description: 'Analysis summary',
        },
      },
      required: [
        'aiScore',
        'strengths',
        'reasonForPoints',
        'weaknesses',
        'summary',
      ],
    };

    const result = (await this.askAi(
      prompt,
      responseSchema,
    )) as AnalyzeResultDto;

    result.jobId = analyzeJobMatchingDto.jobId; // Attach jobId for later reference
    result.profileId = analyzeJobMatchingDto.profileId; // Attach profileId for later reference

    const [edus, exps, skills] = await Promise.all([
      this.prisma.education.findMany({
        where: { profileId: analyzeJobMatchingDto.profileId },
        include: {
          degreeLevel: {
            select: { name: true },
          },
        },
      }),
      this.prisma.experience.findMany({
        where: { profileId: analyzeJobMatchingDto.profileId },
      }),
      this.prisma.profileSkill.findMany({
        where: { profileId: analyzeJobMatchingDto.profileId },
        include: {
          skill: {
            select: { name: true },
          },
        },
      }),
    ]);

    const eduSnapshotted = edus.map((edu) => ({
      university: edu.university,
      fieldOfStudy: edu.fieldOfStudy,
      graduationYear: edu.graduationYear,
      degreeName: edu.degreeName,
      degreeLevel: edu.degreeLevel.name,
    }));

    const expSnapshotted = exps.map((exp) => ({
      jobTitle: exp.jobTitle,
      companyName: exp.companyName,
      summary: exp.summary,
      descriptions: exp.descriptions,
      startDate: exp.startDate,
      endDate: exp.endDate,
    }));

    const skillsSnapshotted = skills.map((skill) => skill.skill.name);

    const aiAnalysisResultData: CreateAiAnalysisResultDto = {
      aiScore: result.aiScore,
      strengths: result.strengths,
      weaknesses: result.weaknesses,
      reasonForPoints: result.reasonForPoints,
      summary: result.summary,
      modelVersion: this.model,
      resumeTextUsed: analyzeJobMatchingDto.applicantSummary,
      resumeUrlUsed: profile.resumeUrl,
      snapshottedEducation: JSON.stringify(eduSnapshotted),
      snapshottedExperience: JSON.stringify(expSnapshotted),
      snapshottedSkills: skillsSnapshotted,
      profileId: analyzeJobMatchingDto.profileId,
      jobPostId: analyzeJobMatchingDto.jobId,
      triggeredByUserId: profile.userId,
    };

    const aiAnalysisResult =
      await this.aiAnalysisResultsService.create(aiAnalysisResultData);

    return { ...result, aiAnalysisResultId: aiAnalysisResult.id };
  }

  async analyzeMultipleJobsForProfile(
    triggeredByUserId: string,
    profileId: string,
    resumeUrl: string,
    profile: string,
    jobsInfo: { jobId: string; jobDescription: string }[],
  ): Promise<AnalyzeResultDto[]> {
    const preResult = await this.prisma.aiAnalysisResult.findMany({
      where: {
        profileId,
        resumeUrlUsed: resumeUrl,
        jobPostId: { in: jobsInfo.map((job) => job.jobId) },
      },
    });

    const existingJobIds = new Set(preResult.map((item) => item.jobPostId));
    const jobsToAnalyze = jobsInfo.filter(
      (job) => !existingJobIds.has(job.jobId),
    );
    const jobsIdList = jobsToAnalyze.map((job) => job.jobId);

    const prompt = `Analyze the suitability between the "applicant" and each "job position" in the list of job positions.

    Applicant profile (already preprocessed text summary):
    ${profile}

    Job details (already preprocessed text summary, including required skills and weights):
    ${jobsToAnalyze.map((job) => JSON.stringify(job)).join('\n\n')}

    Return JSON with the following fields:
    - jobId (unique identifier for the job position)
    - aiScore (0-100) // already respecting the given weights
    - strengths (array of strengths)
    - weaknesses (array of areas for improvement)
    - reasonForPoints (array of reasons for each points given or deducted)
    - summary (analysis summary)
    The response should be an array of objects, one for each job position.
    `;

    const responseSchema: SchemaProperty = {
      type: 'array',
      description: 'List of job matching results',
      items: {
        type: 'object',
        properties: {
          jobId: {
            type: 'string',
            description: 'Unique identifier for the job position',
            enum: jobsIdList, // Restrict jobId to the provided list for better accuracy
          },
          aiScore: {
            type: 'number',
            description:
              'Matching score (0-100), weighted by skills/education/experience',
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
          reasonForPoints: {
            type: 'array',
            description: 'List of reasons for points',
            items: {
              type: 'object',
              properties: {
                pointValue: {
                  type: 'number',
                  description: 'Point value',
                },
                reason: {
                  type: 'string',
                  description: 'Reason for the point value',
                },
              },
            },
          },
          summary: {
            type: 'string',
            description: 'Analysis summary',
          },
        },
        required: [
          'jobId',
          'aiScore',
          'reasonForPoints',
          'strengths',
          'weaknesses',
          'summary',
        ],
      },
    };

    const result = (await this.askAi(
      prompt,
      responseSchema,
    )) as AnalyzeResultDto[];

    result.map((item) => {
      item.profileId = profileId; // Attach profileId for later reference
    });

    const [edu, exp, skill] = await Promise.all([
      this.prisma.education.findMany({
        where: { profileId },
        include: {
          degreeLevel: {
            select: { name: true },
          },
        },
      }),
      this.prisma.experience.findMany({ where: { profileId } }),
      this.prisma.profileSkill.findMany({
        where: { profileId },
        include: {
          skill: {
            select: { name: true },
          },
        },
      }),
    ]);

    const eduSnapshotted = edu.map((edu) => ({
      university: edu.university,
      fieldOfStudy: edu.fieldOfStudy,
      graduationYear: edu.graduationYear,
      degreeName: edu.degreeName,
      degreeLevel: edu.degreeLevel.name,
    }));

    const expSnapshotted = exp.map((exp) => ({
      jobTitle: exp.jobTitle,
      companyName: exp.companyName,
      summary: exp.summary,
      descriptions: exp.descriptions,
      startDate: exp.startDate,
      endDate: exp.endDate,
    }));

    const skillsSnapshotted = skill.map((skill) => skill.skill.name);

    await this.prisma.aiAnalysisResult.createMany({
      data: result.map((item) => ({
        aiScore: item.aiScore,
        strengths: item.strengths,
        weaknesses: item.weaknesses,
        reasonForPoints: item.reasonForPoints,
        summary: item.summary,
        modelVersion: this.model,
        resumeTextUsed: profile,
        resumeUrlUsed: resumeUrl,
        snapshottedEducation: JSON.stringify(eduSnapshotted),
        snapshottedExperience: JSON.stringify(expSnapshotted),
        snapshottedSkills: JSON.stringify(skillsSnapshotted),
        jobPostId: item.jobId,
        profileId: item.profileId,
        triggeredByUserId,
      })),
    });

    const existingResult = preResult.map((item) => ({
      jobId: item.jobPostId,
      profileId: item.profileId,
      aiScore: item.aiScore,
      strengths: Array.isArray(item.strengths)
        ? // eslint-disable-next-line @typescript-eslint/no-base-to-string
          item.strengths.map((s) => String(s))
        : [],
      weaknesses: Array.isArray(item.weaknesses)
        ? // eslint-disable-next-line @typescript-eslint/no-base-to-string
          item.weaknesses.map((s) => String(s))
        : [],
      reasonForPoints: item.reasonForPoints as {
        pointValue: number;
        reason: string;
      }[],
      summary: item.summary,
    }));

    result.push(...existingResult);

    const JobResults = await this.prisma.jobPost.findMany({
      where: {
        id: { in: result.map((r) => r.jobId) },
      },
      select: {
        id: true,
        title: true,
        company: {
          select: {
            name: true,
          },
        },
      },
    });

    result.map((item) => {
      const job = JobResults.find((r) => r.id === item.jobId);
      if (job) item.job = job;
    });

    return result;
  }
}
