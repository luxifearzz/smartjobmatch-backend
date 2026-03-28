export type AiAnalysisResultSchema = {
  jobId: string;
  profileId: string;
  aiScore: number;
  strengths: string[];
  weaknesses: string[];
  skillsAnalysis: { score: number; reason: string };
  experienceAnalysis: { score: number; reason: string };
  educationAnalysis: { score: number; reason: string };
  summary: string;
  job?: {
    id: string;
    title: string;
    company: { name: string };
  };
  aiAnalysisResultId?: string;
};
