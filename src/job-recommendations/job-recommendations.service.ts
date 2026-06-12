import { Injectable, Logger } from '@nestjs/common';
import { Experience, Prisma } from '@prisma/client';
import { AiService } from '../ai/ai.service';
import { PrismaService } from '../prisma/prisma.service';

// ============================================================================
// 1️⃣ Type Definitions
// ============================================================================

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
export class JobRecommendationsService {
  private readonly logger = new Logger(JobRecommendationsService.name);

  constructor(
    private prisma: PrismaService,
    private aiService: AiService,
  ) {}

  /**
   * 🚀 FULL SYSTEM RECOMMENDATION
   * Flow: DB Filter -> Heuristic Rank -> AI Batch Analysis
   */
  async recommendJobsFullSystem(userId: string) {
    // ---------------------------------------------------------
    // 1. ดึง User Profile
    // ---------------------------------------------------------
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      include: profileWithRelationsInclude,
    });

    if (!profile) {
      this.logger.warn(`Profile not found for user ${userId}`);
      return [];
    }

    // ---------------------------------------------------------
    // 2. เตรียมข้อมูลสำหรับ Query (Search Vectors)
    // ---------------------------------------------------------
    const userSkillIds = profile.skills.map((s) => s.skillId);

    const titleKeywords = this.extractKeywordsFromExperience(
      profile.experiences,
    );

    // ✅ เพิ่ม: ดึง ID ของหมวดหมู่ที่ User สนใจ
    // 1. ดึงออกมาใส่ตัวแปรและระบุ Type ว่าเป็น Array ของ Object ที่มี id
    const categories = profile.interestedCategories as { id: string }[];

    // 2. แล้วค่อย map จากตัวแปรนั้น (ESLint จะเลิกบ่นทันที)
    const interestedCategoryIds = categories.map((c) => c.id);
    // สร้างเงื่อนไข OR สำหรับ Prisma
    const orConditions: Prisma.JobPostWhereInput[] = [];

    // Condition A: Skill Match
    if (userSkillIds.length > 0) {
      orConditions.push({
        skillRequirements: {
          some: { skillId: { in: userSkillIds } },
        },
      });
    }

    // Condition B: Keyword Match (จาก Job Title เก่า)
    if (titleKeywords.length > 0) {
      titleKeywords.forEach((keyword) => {
        orConditions.push({
          title: { contains: keyword, mode: 'insensitive' },
        });
      });
    }

    // ✅ Condition C: Category Match (ตรงหมวดหมู่)
    // เงื่อนไขนี้สำคัญมากสำหรับคนย้ายสายงาน หรือคนประสบการณ์น้อย
    if (interestedCategoryIds.length > 0) {
      orConditions.push({
        categoryId: { in: interestedCategoryIds },
      });
    }

    // ถ้าไม่มีข้อมูลอะไรให้ค้นหาเลย ให้ return ว่าง
    if (orConditions.length === 0) {
      return [];
    }

    // ---------------------------------------------------------
    // 3. [Layer 1] Database Candidate Generation
    // ---------------------------------------------------------
    const candidateJobs = await this.prisma.jobPost.findMany({
      take: 50,
      where: {
        isActive: true,
        id: { notIn: profile.applications.map((a) => a.jobPostId) },
        OR: orConditions,
      },
      include: jobWithRelationsInclude,
    });

    if (candidateJobs.length === 0) return [];

    // ---------------------------------------------------------
    // 4. [Layer 2] Heuristic Ranking (In-Memory Scoring)
    // ---------------------------------------------------------
    const scoredJobs = candidateJobs.map((job) => {
      const score = this.calculateHeuristicScore(
        job,
        userSkillIds,
        titleKeywords,
        interestedCategoryIds, // ✅ ส่งหมวดที่สนใจเข้าไปคำนวณคะแนน
      );
      return { job, score };
    });

    // คัด Top 16 ที่คะแนนดีที่สุด
    const topJobs = scoredJobs
      .sort((a, b) => b.score - a.score)
      .slice(0, 16)
      .map((item) => item.job);

    // ---------------------------------------------------------
    // 5. [Layer 3] Batch Processing for AI
    // ---------------------------------------------------------
    const profileSummary = this.generateProfileSummary(profile);
    const batches = this.chunkArray(topJobs, 4);

    const batchPromises = batches.map(async (batchJobs) => {
      const jobsInfo = batchJobs.map((job) => ({
        jobId: job.id,
        jobDescription: this.formatJobForAI(job),
        skillWeight: job.skillWeight,
        experienceWeight: job.experienceWeight,
        educationWeight: job.educationWeight,
      }));

      return this.aiService.analyzeMultipleJobsForProfile(
        userId,
        profile.id,
        profile.updatedAt,
        profileSummary,
        jobsInfo,
      );
    });

    const batchResults = await Promise.all(batchPromises);
    const finalResults = batchResults.flat();
    await this.prisma.profile.update({
      where: { userId },
      data: {
        isResumeAnalyzed: true,
      },
    });

    // ---------------------------------------------------------
    // 6. Final Sort & Return
    // ---------------------------------------------------------
    return finalResults.sort((a, b) => b.aiScore - a.aiScore);
  }

  // ============================================================================
  // 🛠️ HELPER FUNCTIONS
  // ============================================================================

  private extractKeywordsFromExperience(experiences: Experience[]): string[] {
    const stopWords = [
      'senior',
      'junior',
      'lead',
      'manager',
      'intern',
      'part-time',
      'full-time',
      'of',
      'at',
      'the',
      'and',
      'specialist',
      'officer',
    ];
    const keywords = new Set<string>();

    experiences.forEach((exp) => {
      const words = exp.jobTitle.split(/[\s/-]+/);
      words.forEach((w) => {
        const cleanWord = w.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (cleanWord.length > 2 && !stopWords.includes(cleanWord)) {
          keywords.add(cleanWord);
        }
      });
    });

    return Array.from(keywords);
  }

  private calculateHeuristicScore(
    job: JobWithRelations,
    userSkillIds: string[],
    titleKeywords: string[],
    interestedCategoryIds: string[], // ✅ รับ parameter เพิ่ม
  ): number {
    let score = 0;

    // 1. Skill Score (Max ~50)
    const jobSkillIds = job.skillRequirements.map((s) => s.skillId);
    const matchedSkills = jobSkillIds.filter((id) => userSkillIds.includes(id));

    if (jobSkillIds.length > 0) {
      score += (matchedSkills.length / jobSkillIds.length) * 50;
    }

    // 2. Keyword Score (Max 30)
    const jobTitleLower = job.title.toLowerCase();
    const matchedKeywords = titleKeywords.filter((kw) =>
      jobTitleLower.includes(kw),
    );
    score += Math.min(matchedKeywords.length * 10, 30);

    // ✅ 3. Category Score (Bonus 20 Points)
    // ถ้างานนี้อยู่ในหมวดที่ User สนใจ ให้คะแนนพิเศษ
    if (job.categoryId && interestedCategoryIds.includes(job.categoryId)) {
      score += 20;
    }

    return score;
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

  private chunkArray<T>(array: T[], size: number): T[][] {
    const result: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      result.push(array.slice(i, i + size));
    }
    return result;
  }
}
