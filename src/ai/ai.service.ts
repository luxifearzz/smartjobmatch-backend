import { GenerateContentResponse, GoogleGenAI } from '@google/genai';
import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiAnalysisResult, Month } from '@prisma/client';
import { AiAnalysisResultsService } from 'src/ai-analysis-results/ai-analysis-results.service';
import { CreateAiAnalysisResultDto } from 'src/ai-analysis-results/dto/create-ai-analysis-result.dto';
import { EnumsService } from 'src/enums/enums.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { SnapshotsService } from 'src/snapshots/snapshots.service';
import { ResponseObjectSchema, SchemaProperty } from 'src/types/geminiSchema';
import { PdfService } from '../pdf/pdf.service';
import { AnalyzeJobMatchingDto } from './dto/analyze-job-matching.dto';
import { AnalyzeResultDto } from './dto/analyze-result.dto';
import ExtractResumeInfoDto from './dto/extract-resume-info.dto';
import { ResumeDto } from './dto/resume.dto';

@Injectable()
export class AiService implements OnModuleInit {
  private client!: GoogleGenAI;
  private model: string = 'gemini-2.5-flash';
  private readonly matchScoreResponseSchema: ResponseObjectSchema = {
    type: 'object',
    properties: {
      skillsAnalysis: {
        type: 'object',
        properties: {
          score: {
            type: 'number',
            description: 'Score out of 100 based strictly on skill matching.',
          },
          reason: {
            type: 'string',
            description: 'Explanation for the skill score in English.',
          },
        },
        required: ['score', 'reason'],
      },
      educationAnalysis: {
        type: 'object',
        properties: {
          score: {
            type: 'number',
            description: 'Score out of 100 based on education matching.',
          },
          reason: {
            type: 'string',
            description: 'Explanation for the education score in English.',
          },
        },
        required: ['score', 'reason'],
      },
      experienceAnalysis: {
        type: 'object',
        properties: {
          score: {
            type: 'number',
            description:
              'Score out of 100 based on years and relevance of experience.',
          },
          reason: {
            type: 'string',
            description: 'Explanation for the experience score in English.',
          },
        },
        required: ['score', 'reason'],
      },
      strengths: {
        type: 'array',
        items: { type: 'string' },
        description: 'Top 3 strengths of the candidate.',
      },
      weaknesses: {
        type: 'array',
        items: { type: 'string' },
        description: 'Top 3 weaknesses or missing qualifications.',
      },
      summary: {
        type: 'string',
        description:
          'Overall executive summary of the match (max 2 sentences).',
      },
    },
    required: [
      'skillsAnalysis',
      'educationAnalysis',
      'experienceAnalysis',
      'strengths',
      'weaknesses',
      'summary',
    ],
  };

  getModel() {
    return this.model;
  }

  constructor(
    private readonly pdfService: PdfService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly enumsService: EnumsService,
    private readonly aiAnalysisResultsService: AiAnalysisResultsService,
    private readonly snapshotsService: SnapshotsService,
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
            temperature: 0,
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
You are an Elite HR Data Extraction AI. Your primary task is to extract factual information from the provided candidate's resume and format it strictly according to the requested JSON schema.

### EXPLICIT CONSTRAINTS & RULES:
1. EXTRACT ONLY EXPLICIT FACTS: Do not infer, guess, or make up any information that is not explicitly written in the resume.
2. MISSING DATA HANDLING: If a specific piece of information (e.g., phone number, soft skills, specific dates) is not found, DO NOT include that key in the output, or return an empty array if the expected type is an array. NEVER use placeholder strings like 'NULL', 'N/A', 'Unknown', or 'Not Mentioned'.
3. DATE FORMATTING: Ensure all dates (startDate, endDate) are formatted as ISO 8601 (YYYY-MM-DD) if the exact day is known, or default to the first day of the month (YYYY-MM-01) if only the month and year are provided.
4. CATEGORIZATION: For 'degreeLevelCode' and 'interestedCategories', strictly map the extracted data to the provided ENUM values.
5. INFER CATEGORIES: If 'interestedCategories' is not found in the resume, this is the only time to infer the categories based on the 'skills' and other relevant information. give at least 2 categories.

### CONTEXT (RAW RESUME TEXT):
"""
${extractResumeInfoDto.rawText}
"""

Extract the data and return the structured JSON object now.
`;

    const [categoryListObj, DEGREE_LEVEL_CODE_OBJ] = await Promise.all([
      this.enumsService.findAllCategories(),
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
        linkedInUrl: {
          type: 'string',
          description: 'LinkedIn profile URL (if available)',
        },
        githubUrl: {
          type: 'string',
          description: 'GitHub profile URL (if available)',
        },
        interestedCategories: {
          type: 'array',
          description: `This user's interest category array. infer from this user relevant information (e.g., ${categoryList.join(', ')})`,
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
                description: 'Start date (ISO 8601 format: YYYY-MM-DD).',
              },
              endDate: {
                type: 'string',
                description: 'End date (ISO 8601 format: YYYY-MM-DD).',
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
                enum: [...Object.values(Month)],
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
      // บังคับแค่ข้อมูลที่จำเป็นจริงๆ ในการสร้าง Record เบื้องต้น
      required: [
        // 'firstName',
        // 'lastName',
        'experiences',
        'educations',
        'skills',
        'interestedCategories',
      ],
    };

    return (await this.askAi(prompt, responseSchema)) as ResumeDto;
  }

  private async findAnalysisResultExist(
    profileId: string,
    profileUpdatedAt: Date,
    jobId: string,
  ): Promise<AiAnalysisResult | undefined> {
    const aiAnalysisResult = await this.prisma.aiAnalysisResult.findFirst({
      where: {
        createdAt: { gte: profileUpdatedAt },
        profileId,
        jobPostId: jobId,
      },
      orderBy: { createdAt: 'desc' },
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
      profile.id,
      profile.updatedAt,
      analyzeJobMatchingDto.jobId,
    );

    if (existedAnalysisResult)
      return {
        aiAnalysisResultId: existedAnalysisResult.id,
        jobId: analyzeJobMatchingDto.jobId,
        profileId: analyzeJobMatchingDto.profileId,
        aiScore: existedAnalysisResult.aiScore,
        skillsAnalysis: { score: 0, reason: '' },
        educationAnalysis: { score: 0, reason: '' },
        experienceAnalysis: { score: 0, reason: '' },
        strengths: [],
        weaknesses: [],
        summary: existedAnalysisResult.summary,
      };

    const prompt = `
You are an Expert Senior Recruiter and AI Talent Analyst. Your task is to strictly evaluate a candidate's profile against a Job Description and provide a comprehensive, structured analysis.

### CHAIN-OF-THOUGHT REASONING & SCORING GUIDELINES:
For each core category ('skillsAnalysis', 'educationAnalysis', 'experienceAnalysis'):
1. Step 1 (Reasoning): First, analyze the candidate's qualifications against the job requirements. Write a concise, logical explanation in the 'reason' field in English.
2. Step 2 (Scoring): Based on your reasoning, assign a 'score' from 0 to 100.
   - 100: Exact or Perfect match (Fully meets or exceeds the stated requirements)
   - 75-99: Strong match (Meets most key requirements)
   - 50-74: Partial match (Meets some requirements, needs training)
   - 1-49: Weak match (Lacks fundamental requirements)
   - 0: Completely irrelevant

### ANTI-HEDGING RULE (CRITICAL):
Do NOT hesitate to give a perfect 100 if the candidate meets the exact requirements asked for in the job description. Do not artificially lower scores to 95 or 98 out of a bias that "nobody is perfect". 100 means "fully qualified for the requirement", not "flawless in every aspect of life".

### EXPLICIT CONSTRAINTS:
- 'strengths': List exactly the top 3 strengths as concise strings.
- 'weaknesses': List up to 3 missing qualifications or areas for improvement.
- 'summary': Write a maximum 2-sentence executive summary of the overall match.

### CONTEXT:
[JOB DESCRIPTION]
"""
${analyzeJobMatchingDto.jobDescription}
"""

[CANDIDATE PROFILE]
"""
${analyzeJobMatchingDto.applicantSummary}
"""

Evaluate the candidate and return the structured JSON object now.
`;

    const responseSchema: ResponseObjectSchema = this.matchScoreResponseSchema;

    const result = (await this.askAi(
      prompt,
      responseSchema,
    )) as AnalyzeResultDto;

    result.aiScore =
      (result.skillsAnalysis.score * analyzeJobMatchingDto.skillWeight) / 100 +
      (result.educationAnalysis.score * analyzeJobMatchingDto.educationWeight) /
        100 +
      (result.experienceAnalysis.score *
        analyzeJobMatchingDto.experienceWeight) /
        100;
    result.jobId = analyzeJobMatchingDto.jobId; // Attach jobId for later reference
    result.profileId = analyzeJobMatchingDto.profileId; // Attach profileId for later reference

    //     console.log(`
    // PROMPT:
    // ${prompt}
    // ===
    // RESPONSE:
    // ${JSON.stringify(result, null, 2)}
    // ===
    // AI Skills score: ${result.skillsAnalysis.score} (weight ${analyzeJobMatchingDto.skillWeight}%)
    // AI Education score: ${result.educationAnalysis.score} (weight ${analyzeJobMatchingDto.educationWeight}%)
    // AI Experience score: ${result.experienceAnalysis.score} (weight ${analyzeJobMatchingDto.experienceWeight}%)
    // -
    // Final Score after weighted: ${result.aiScore}
    // `);

    const profileData = await this.prisma.profile.findUniqueOrThrow({
      where: {
        id: analyzeJobMatchingDto.profileId,
      },
      include: {
        educations: {
          include: {
            degreeLevel: {
              select: { name: true },
            },
          },
        },
        experiences: true,
        skills: {
          select: {
            skill: {
              select: { name: true },
            },
          },
        },
      },
    });

    const edus = profileData.educations;
    const exps = profileData.experiences;
    const skills = profileData.skills;

    const eduSnapshotted =
      this.snapshotsService.createEducationSnapshotted(edus);

    const expSnapshotted =
      this.snapshotsService.createExperienceSnapshotted(exps);

    const skillsSnapshotted =
      this.snapshotsService.createSkillsSnapshotted(skills);

    const aiAnalysisResultData: CreateAiAnalysisResultDto = {
      aiScore: result.aiScore,
      strengths: result.strengths,
      weaknesses: result.weaknesses,
      skillsAnalysis: result.skillsAnalysis,
      experienceAnalysis: result.experienceAnalysis,
      educationAnalysis: result.educationAnalysis,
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
    updatedAt: Date,
    profile: string,
    jobsInfo: {
      jobId: string;
      jobDescription: string;
      skillWeight: number;
      educationWeight: number;
      experienceWeight: number;
    }[],
  ): Promise<AnalyzeResultDto[]> {
    const preResults = await this.prisma.aiAnalysisResult.findMany({
      where: {
        profileId,
        createdAt: { gte: updatedAt },
        jobPostId: { in: jobsInfo.map((job) => job.jobId) },
      },
    });

    const existingJobIds = new Set(preResults.map((item) => item.jobPostId));
    const jobsToAnalyze = jobsInfo.filter(
      (job) => !existingJobIds.has(job.jobId),
    );
    const jobsIdList = jobsToAnalyze.map((job) => job.jobId);

    const prompt = `
You are an Expert Senior Recruiter and AI Talent Analyst. Your task is to evaluate ONE candidate's profile against an ARRAY of Job Descriptions simultaneously.

### BATCH PROCESSING CONSTRAINTS:
1. You MUST evaluate the candidate against EVERY job provided in the jobs array.
2. Your response must be an ARRAY of JSON objects, containing the exact same number of elements as the input jobs array.
3. Crucially, each evaluation object MUST include the exact 'jobId' corresponding to the job being evaluated. Do not alter or mix up the job IDs.

### REASONING & SCORING GUIDELINES:
For each job evaluation (skills, education, experience):
- Always generate the 'reason' logically in English FIRST, then assign a 'score' (0-100) based on that reason. (100=Exact/Perfect, 75-99=Strong, 50-74=Partial, <50=Weak).
- ANTI-HEDGING RULE: If the candidate's qualification exactly matches the job's requirement, you MUST give a score of exactly 100 for that category. Do not give 95 or 98 just because they don't "exceed" requirements. 100 means fully qualified.
- Provide up to 3 strengths, up to 3 weaknesses, and a 2-sentence summary tailored specifically to how the candidate fits THAT particular job.
- If some sort of skills can be infer that the person has other skill (like Next.js can infer that can be React.js), please infer them.

### CONTEXT:
[CANDIDATE PROFILE]
"""
${profile}
"""

[JOBS TO ANALYZE (ARRAY)]
"""
[${jobsToAnalyze.map((job) => JSON.stringify(job)).join('\n')}]
"""

Process the batch evaluation and return the JSON array now.
`;

    const weightMappedJobs = new Map<
      string,
      { skillWeight: number; educationWeight: number; experienceWeight: number }
    >();
    jobsToAnalyze.forEach((job) => {
      weightMappedJobs.set(job.jobId, {
        skillWeight: job.skillWeight,
        educationWeight: job.educationWeight,
        experienceWeight: job.experienceWeight,
      });
    });

    const responseSchema: SchemaProperty = {
      type: 'array',
      description: 'List of job matching results',
      items: {
        type: 'object',
        properties: {
          ...this.matchScoreResponseSchema.properties,
          jobId: {
            type: 'string',
            description: 'Unique identifier for the job position',
            enum: jobsIdList, // Restrict jobId to the provided list for better accuracy
          },
        },
        required: [
          'jobId',
          'skillsAnalysis',
          'educationAnalysis',
          'experienceAnalysis',
          'strengths',
          'weaknesses',
          'summary',
        ],
      },
    };

    const resultsResponse = (await this.askAi(
      prompt,
      responseSchema,
    )) as AnalyzeResultDto[];

    //     console.log(`
    // Batch analyze result:
    // ${resultsResponse
    //   .map((item) => {
    //     const simplifyData = {
    //       jobId: item.jobId,
    //       skillsScore: item.skillsAnalysis.score,
    //       experienceScore: item.experienceAnalysis.score,
    //       educationScore: item.educationAnalysis.score,
    //     };
    //     return JSON.stringify(simplifyData, null, 2);
    //   })
    //   .join('\n')}
    //       `);

    const results = resultsResponse.map((item) => {
      const { skillWeight, experienceWeight, educationWeight } =
        weightMappedJobs.get(item.jobId) || {
          skillWeight: 34,
          experienceWeight: 33,
          educationWeight: 33,
        };
      return {
        ...item,
        aiScore:
          (item.skillsAnalysis.score * skillWeight) / 100 +
          (item.experienceAnalysis.score * experienceWeight) / 100 +
          (item.educationAnalysis.score * educationWeight) / 100,
      };
    });

    results.map((item) => {
      item.profileId = profileId; // Attach profileId for later reference
    });

    const profileData = await this.prisma.profile.findUniqueOrThrow({
      where: {
        id: profileId,
      },
      include: {
        educations: {
          include: {
            degreeLevel: {
              select: { name: true },
            },
          },
        },
        experiences: true,
        skills: {
          select: {
            skill: {
              select: { name: true },
            },
          },
        },
      },
    });

    const edus = profileData.educations;
    const exps = profileData.experiences;
    const skills = profileData.skills;

    const eduSnapshotted =
      this.snapshotsService.createEducationSnapshotted(edus);

    const expSnapshotted =
      this.snapshotsService.createExperienceSnapshotted(exps);

    const skillsSnapshotted =
      this.snapshotsService.createSkillsSnapshotted(skills);

    const data = results.map((item) => ({
      aiScore: item.aiScore,
      strengths: item.strengths,
      weaknesses: item.weaknesses,
      skillsAnalysis: item.skillsAnalysis,
      experienceAnalysis: item.experienceAnalysis,
      educationAnalysis: item.educationAnalysis,
      summary: item.summary,
      modelVersion: this.model,
      resumeTextUsed: profile,
      resumeUrlUsed: profileData.resumeUrl,
      snapshottedEducation: JSON.stringify(eduSnapshotted),
      snapshottedExperience: JSON.stringify(expSnapshotted),
      snapshottedSkills: skillsSnapshotted,
      jobPostId: item.jobId,
      profileId: item.profileId,
      triggeredByUserId,
    }));

    const existingResults = preResults.map((item) => ({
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
      skillsAnalysis: item.skillsAnalysis as { score: number; reason: string },
      experienceAnalysis: item.experienceAnalysis as {
        score: number;
        reason: string;
      },
      educationAnalysis: item.educationAnalysis as {
        score: number;
        reason: string;
      },
      summary: item.summary,
    }));

    results.push(...existingResults);

    const [JobResults, _] = await Promise.all([
      this.prisma.jobPost.findMany({
        where: {
          id: { in: results.map((r) => r.jobId) },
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
      }),
      this.prisma.aiAnalysisResult.createMany({ data }),
    ]);

    results.map((item) => {
      const job = JobResults.find((r) => r.id === item.jobId);
      if (job) item.job = job;
    });

    return results;
  }
}
