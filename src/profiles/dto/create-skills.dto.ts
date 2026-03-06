import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsNotEmpty, IsString } from 'class-validator';

export class CreateSkillsDto {
  @ApiProperty({
    description: 'Array of skills',
    example: ['JavaScript', 'React', 'Node.js'],
  })
  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  skills!: string[];
}
