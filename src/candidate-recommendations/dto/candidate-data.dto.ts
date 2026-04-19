export class CandidateDataDto {
  id!: string;
  summary!: string | null;
  resumeText!: string | null;
  resumeUrl!: string | null;
  updatedAt!: Date;
  experiences!: {
    summary: string | null;
    descriptions: string[];
    jobTitle: string;
    companyName: string | null;
  }[];
  educations!: {
    fieldOfStudy: string;
    degreeLevel: {
      name: string;
    };
    university: string;
    degreeName: string | null;
  }[];
  skills!: {
    skill: {
      name: string;
    };
  }[];
}
