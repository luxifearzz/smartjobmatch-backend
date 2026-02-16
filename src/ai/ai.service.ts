import { GenerateContentResponse, GoogleGenAI } from '@google/genai';
import {
  Injectable,
  InternalServerErrorException,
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
  private async askAI(
    prompt: string,
    responseSchema: SchemaProperty,
  ): Promise<any> {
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
      3. Work experience (Experience table): Job title, company, description, start date, end date (if available). not include personal project
      4. Education (Education table): University, field of study, graduation year, degree level (e.g., Bachelor's, Master's, Doctorate), degree name (e.g., Bachelor's of Science).
      5. Skills: List all skills found (e.g., Programming, English, Leadership)
      6. Categories: Suggest relevant job categories for this applicant based on the resume content as array of strings (e.g., ["Software Development", "Data Science", "Marketing"])
      
      Notes:
      - For dates: Use ISO 8601 format (YYYY-MM-DD). If date is not found, use null
      - For degree level: Use the degree name as specified in the resume (e.g., "Bachelor's Degree", "Master's", "Doctorate")
      - For skills: Only include skills that are useful for job applications (e.g., programming languages, foreign languages, technical skills, soft skills)
      - For summary: Write a brief summary about experience, key skills, and applicant's strengths (maximum 500 words)
      
      Resume text:
      ${extractResumeInfoDto.rawText}
    `;

    const categoryList = (await this.categoriesService.findAll()).map(
      (c) => c.name,
    );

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
              description: {
                type: 'string',
                description:
                  'Job description, responsibilities, and key achievements',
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
            required: ['jobTitle', 'companyName'],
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
                description: 'Field of study',
              },
              graduationYear: {
                type: 'number',
                description: 'Graduation year (CE)',
              },
              degreeLevel: {
                type: 'string',
                description:
                  'Degree level (e.g., "Bachelor\'s Degree", "Master\'s", "Doctorate") not include degree name (e.g., "Bachelor\'s of Science")',
              },
              degreeName: {
                type: 'string',
                description:
                  'Degree Name (e.g., "Bachelor\'s of Science", "Master of Business Administration"',
              },
            },
            required: ['university', 'degreeLevel', 'degreeName'],
          },
        },
        // Skills array
        skills: {
          type: 'array',
          description:
            'List of all skills (e.g., programming languages, foreign languages, technical skills, soft skills)',
          items: {
            type: 'string',
            description: 'Skill name',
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
        'interestedCategories',
      ],
    };

    return (await this.askAI(prompt, responseSchema)) as ResumeDto;
  }

  /**
   * UC7 & UC19: Analyze matching score (Matching Analysis)
   */
  async analyzeJobMatching(
    analyzeJobMatchingDto: AnalyzeJobMatchingDto,
  ): Promise<AnalyzeResultDto> {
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
        summary: {
          type: 'string',
          description: 'Analysis summary',
        },
      },
      required: ['aiScore', 'strengths', 'weaknesses', 'summary'],
    };

    const result = (await this.askAI(
      prompt,
      responseSchema,
    )) as AnalyzeResultDto;
    result.jobId = analyzeJobMatchingDto.jobId; // Attach jobId for later reference
    result.profileId = analyzeJobMatchingDto.profileId; // Attach profileId for later reference

    return result;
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
          summary: {
            type: 'string',
            description: 'Analysis summary',
          },
        },
        required: ['jobId', 'aiScore', 'strengths', 'weaknesses', 'summary'],
      },
    };

    const result = (await this.askAI(
      prompt,
      responseSchema,
    )) as AnalyzeResultDto[];

    result.map((item) => {
      item.profileId = profileId; // Attach profileId for later reference
    });

    const [edu, exp, skill] = await Promise.all([
      this.prisma.education.findMany({ where: { profileId } }),
      this.prisma.experience.findMany({ where: { profileId } }),
      this.prisma.profileSkill.findMany({ where: { profileId } }),
    ]);

    await this.prisma.aiAnalysisResult.createMany({
      data: result.map((item) => ({
        aiScore: item.aiScore,
        strengths: item.strengths,
        weaknesses: item.weaknesses,
        summary: item.summary,
        modelVersion: this.model,
        resumeTextUsed: profile,
        resumeUrlUsed: resumeUrl,
        snapshottedEducation: JSON.stringify(edu),
        snapshottedExperience: JSON.stringify(exp),
        snapshottedSkills: JSON.stringify(skill),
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
      summary: item.summary,
    }));

    result.push(...existingResult);

    return result;
  }
}
