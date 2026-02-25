export class AnalyzeResultDto {
  jobId!: string;
  profileId!: string;
  aiScore!: number;
  strengths!: string[];
  weaknesses!: string[];
  summary!: string;
  job?: { id: string; title: string; company: { name: string } };
  aiAnalysisResultId?: string;
}
