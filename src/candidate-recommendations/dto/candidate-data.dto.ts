export class CandidateDataDto {
  id!: string;
  summary!: string | null;
  resumeText!: string | null;
  resumeUrl!: string | null;
  experiences!: {
    description: string | null;
    jobTitle: string;
    companyName: string | null;
  }[];
  educations!: {
    fieldOfStudy: string | null;
    degreeLevel: {
      name: string;
    };
    university: string;
    degreeName: string;
  }[];
  skills!: {
    skill: {
      name: string;
    };
  }[];
}
