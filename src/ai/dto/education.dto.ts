import { Month } from '@prisma/client';

export class EducationDto {
  readonly university!: string;
  readonly fieldOfStudy?: string;
  readonly startMonth?: Month;
  readonly startYear?: number;
  readonly graduationMonth?: Month;
  readonly graduationYear?: number;
  readonly degreeName!: string;
  readonly gpa?: number;
  readonly degreeLevel!: string; // Degree level name (e.g., "Bachelor's Degree", "Master's")
}
