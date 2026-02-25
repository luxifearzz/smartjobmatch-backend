export type AiAnalysisResultSchema = {
  jobId: string;
  profileId: string;
  aiScore: number;
  strengths: string[];
  weaknesses: string[];
  reasonForPoints?: { pointValue: number; reason: string }[];
  summary: string;
  job?: {
    id: string;
    title: string;
    company: { name: string };
  };
  aiAnalysisResultId?: string;
};
