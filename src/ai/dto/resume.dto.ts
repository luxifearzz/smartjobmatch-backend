import { ApiPropertyOptional } from '@nestjs/swagger';
import { ExperienceDto } from './experience.dto';
import { EducationDto } from './education.dto';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';

export class ResumeDto {
  @ApiPropertyOptional({
    description: 'First name of the user',
    example: 'John',
  })
  readonly firstName?: string;

  @ApiPropertyOptional({
    description: 'Last name of the user',
    example: 'Doe',
  })
  readonly lastName?: string;

  @ApiPropertyOptional({
    description: 'Summary of the user',
    example: 'Experienced software engineer',
  })
  readonly summary?: string;

  @ApiPropertyOptional({
    description: 'Array of experience objects',
    type: () => ExperienceDto,
  })
  @ValidateNested()
  @Type(() => ExperienceDto)
  readonly experiences?: Array<ExperienceDto>;

  @ApiPropertyOptional({
    description: 'Array of education objects',
    type: () => EducationDto,
    example: [
      {
        university: 'ABC University',
        fieldOfStudy: 'Computer Science',
        degreeLevel: 'Bachelor',
        degreeName: 'Bachelor of Computer Science',
        startMonth: 'January',
        startYear: 2018,
        graduationMonth: 'May',
        graduationYear: 2022,
      },
    ],
  })
  @ValidateNested()
  @Type(() => EducationDto)
  readonly educations?: Array<EducationDto>;

  @ApiPropertyOptional({
    description: 'Array of skills',
    type: () => String,
    example: ['Software Engineer', 'Cloud Engineer'],
  })
  @Type(() => String)
  readonly skills?: Array<string>;

  @ApiPropertyOptional({
    description: 'Phone number of the user',
    example: '123-456-7890',
  })
  readonly phone?: string;

  @ApiPropertyOptional({
    description: 'Array of interested categories',
    type: () => String,
    example: ['Software Engineer', 'Cloud Engineer'],
  })
  @Type(() => String)
  readonly interestedCategories?: Array<string>;
}
