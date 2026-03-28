export class CandidateAiResponse {
  profileId!: string;
  aiScore!: number;
  skillsAnalysis!: { score: number; reason: string };
  educationAnalysis!: { score: number; reason: string };
  experienceAnalysis!: { score: number; reason: string };
  strengths!: string[];
  weaknesses!: string[];
  summary!: string;
}
