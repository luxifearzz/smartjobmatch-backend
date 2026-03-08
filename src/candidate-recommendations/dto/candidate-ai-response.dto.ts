export class CandidateAiResponse {
  profileId!: string;
  aiScore!: number;
  reasonForPoints!: { pointValue: number; reason: string }[];
  strengths!: string[];
  weaknesses!: string[];
  summary!: string;
}
