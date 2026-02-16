export class AnalyzeResultDto {
  jobId: string;
  profileId: string;
  aiScore: number;
  strengths: string[];
  weaknesses: string[];
  summary: string;
}
