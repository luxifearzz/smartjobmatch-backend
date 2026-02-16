export class EducationDto {
  readonly university!: string;
  readonly fieldOfStudy?: string;
  readonly graduationYear?: number;
  readonly degreeName!: string;
  readonly degreeLevel!: string; // Degree level name (e.g., "Bachelor's Degree", "Master's")
}
