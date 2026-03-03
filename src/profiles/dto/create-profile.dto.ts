import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class CreateProfileDto {
  @ApiProperty({
    description: 'searchable status of the profile',
    example: true,
    required: false,
  })
  @IsBoolean()
  @IsOptional()
  isSearchable?: boolean;
}
