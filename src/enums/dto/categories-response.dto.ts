import { ApiProperty } from '@nestjs/swagger';

export class CategoriesResponseDto {
  @ApiProperty({
    description: 'Category UUID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id!: string;

  @ApiProperty({
    description: 'Category name',
    example: 'Information Technology (IT)',
  })
  name!: string;
}
