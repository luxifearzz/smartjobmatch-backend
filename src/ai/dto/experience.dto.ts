import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ExperienceDto {
  @ApiProperty({
    description: 'Job title',
    example: 'Software Engineer',
  })
  readonly jobTitle!: string;

  @ApiProperty({
    description: 'Company name',
    example: 'ABC Company',
  })
  readonly companyName!: string;

  @ApiPropertyOptional({
    description: 'Summary of the job',
    example: 'Developed software applications for clients',
  })
  readonly summary?: string;

  @ApiPropertyOptional({
    description: 'Array of job descriptions',
    example: [
      'Developed software applications for clients',
      'Managed team of developers',
    ],
  })
  readonly descriptions?: string[];

  @ApiPropertyOptional({
    description: 'Start date of the job',
    example: '2020-01-01',
  })
  readonly startDate?: Date;

  @ApiPropertyOptional({
    description: 'End date of the job',
    example: '2020-12-31',
  })
  readonly endDate?: Date;
}
