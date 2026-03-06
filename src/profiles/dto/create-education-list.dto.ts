import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import { CreateEducationDto } from './create-education.dto';

export class CreateEducationListDto {
  @ApiProperty({
    type: () => CreateEducationDto,
    isArray: true,
  })
  @ValidateNested({ each: true })
  @Type(() => CreateEducationDto)
  educations!: CreateEducationDto[];
}
