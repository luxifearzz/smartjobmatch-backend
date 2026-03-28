export class AnalyzeResultDto {
  jobId!: string;
  profileId!: string;
  skillsAnalysis!: { score: number; reason: string };
  educationAnalysis!: { score: number; reason: string };
  experienceAnalysis!: { score: number; reason: string };
  strengths!: string[];
  weaknesses!: string[];
  summary!: string;
  aiScore!: number;
  job?: { id: string; title: string; company: { name: string } };
  aiAnalysisResultId?: string;
}
