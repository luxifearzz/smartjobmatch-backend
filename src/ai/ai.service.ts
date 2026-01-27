import {
  Injectable,
  InternalServerErrorException,
  OnModuleInit,
} from '@nestjs/common';
import { GenerateContentResponse, GoogleGenAI } from '@google/genai';
import { PdfService } from '../pdf/pdf.service';
import ObjectSchema from './dto/ObjectSchema';
import ExtractResumeInfoDto from './dto/extract-resume-info.dto';
import AnalyzeJobMatchingDto from './dto/analyze-job-matching.dto';
import { ResumeDto } from './dto/resume.dto';

@Injectable()
export class AiService implements OnModuleInit {
  private client: GoogleGenAI;
  private model: string = 'gemini-2.5-flash';

  getModel() {
    return this.model;
  }

  constructor(private readonly pdfService: PdfService) {}

  onModuleInit() {
    this.client = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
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
    responseSchema: ObjectSchema,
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
      
      Notes:
      - For dates: Use ISO 8601 format (YYYY-MM-DD). If date is not found, use null
      - For degree level: Use the degree name as specified in the resume (e.g., "Bachelor's Degree", "Master's", "Doctorate")
      - For skills: Only include skills that are useful for job applications (e.g., programming languages, foreign languages, technical skills, soft skills)
      - For summary: Write a brief summary about experience, key skills, and applicant's strengths (maximum 500 words)
      
      Resume text:
      ${extractResumeInfoDto.rawText}
    `;

    // Google's API supports full JSON Schema with nested objects/arrays
    // Using 'any' type assertion to support nested schema structure
    const responseSchema: any = {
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
      ],
    };

    return (await this.askAI(
      prompt,
      responseSchema as ObjectSchema,
    )) as ResumeDto;
  }

  /**
   * UC7 & UC19: Analyze matching score (Matching Analysis)
   */
  async analyzeJobMatching(
    analyzeJobMatchingDto: AnalyzeJobMatchingDto,
  ): Promise<{
    aiScore: number;
    strengths: string[];
    weaknesses: string[];
    summary: string;
  }> {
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

    const responseSchema: any = {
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
      responseSchema as ObjectSchema,
    )) as {
      aiScore: number;
      strengths: string[];
      weaknesses: string[];
      summary: string;
    };

    return result;
  }
}
