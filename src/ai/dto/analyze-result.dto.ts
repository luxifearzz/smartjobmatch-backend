export class AnalyzeResultDto {
  jobId!: string;
  profileId!: string;
  strengths!: string[];
  weaknesses!: string[];
  reasonForPoints!: { pointValue: number; reason: string }[];
  aiScore!: number;
  summary!: string;
  job?: { id: string; title: string; company: { name: string } };
  aiAnalysisResultId?: string;
}
