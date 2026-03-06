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
  readonly degreeLevelCode!: string; // Degree level code (e.g., 'BACHELOR', 'MASTER', 'DOCTORATE', 'PRIMARY', 'SECONDARY')
}
