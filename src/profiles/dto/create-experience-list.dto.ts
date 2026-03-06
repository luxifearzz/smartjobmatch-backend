import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import { CreateExperienceDto } from './create-experience.dto';

export class CreateExperienceListDto {
  @ApiProperty({
    type: () => CreateExperienceDto,
    isArray: true,
  })
  @ValidateNested({ each: true })
  @Type(() => CreateExperienceDto)
  experiences!: CreateExperienceDto[];
}
