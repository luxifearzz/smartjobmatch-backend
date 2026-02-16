import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class ExtractResumeInfoDto {
  @IsNotEmpty({ message: 'The raw text of the resume is required' })
  @IsString({ message: 'The raw text of the resume must be a string' })
  @ApiProperty({
    description: 'The raw text of the resume',
    example:
      "John Doe is a software engineer with 5 years of experience in the industry. He has a Bachelor's degree in Computer Science from the University of California, Los Angeles.",
  })
  rawText!: string;
}

export default ExtractResumeInfoDto;
