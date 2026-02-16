import { EducationDto } from './education.dto';
import { ExperienceDto } from './experience.dto';

export class ResumeDto {
  readonly firstName?: string;
  readonly lastName?: string;
  readonly summary!: string;
  readonly experiences?: Array<ExperienceDto>;
  readonly educations?: Array<EducationDto>;
  readonly skills?: Array<string>;
  readonly phone?: string;
  readonly interestedCategories?: Array<string>;
}
