export class CreateAiAnalysisResultDto {
  aiScore!: number;
  strengths!: string[];
  weaknesses!: string[];
  skillsAnalysis!: { score: number; reason: string };
  experienceAnalysis!: { score: number; reason: string };
  educationAnalysis!: { score: number; reason: string };
  summary!: string;
  modelVersion!: string;
  resumeTextUsed!: string;
  resumeUrlUsed!: string;
  snapshottedEducation!: string;
  snapshottedExperience!: string;
  snapshottedSkills!: string[];
  profileId!: string;
  jobPostId!: string;
  triggeredByUserId!: string;
}
