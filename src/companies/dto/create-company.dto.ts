import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, TransformFnParams } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, IsUrl } from 'class-validator';

export class CreateCompanyDto {
  @ApiProperty({
    description: 'Company name',
    example: 'Technology Company Limited',
  })
  @IsNotEmpty({ message: 'Company name is required' })
  @IsString()
  name!: string;

  @ApiPropertyOptional({
    description: 'Company description',
    example: 'Technology company that specializes in AI...',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Company website',
    example: 'https://company.tech',
  })
  @Transform(({ value }: TransformFnParams): string | undefined =>
    typeof value === 'string' && value.trim() === '' ? undefined : value,
  )
  @IsOptional()
  @IsUrl({}, { message: 'Please enter a valid company website URL' })
  website?: string;

  @ApiPropertyOptional({
    description: 'Company logo URL',
    example: 'https://storage.googleapis.com/bucket/logo.png',
  })
  @Transform(({ value }: TransformFnParams): string | undefined =>
    typeof value === 'string' && value.trim() === '' ? undefined : value,
  )
  @IsOptional()
  @IsUrl({}, { message: 'Please enter a valid company logo URL' })
  logoUrl?: string;

  @ApiPropertyOptional({
    description: 'Industry type',
    example: 'Technology',
  })
  @IsOptional()
  @IsString()
  industry?: string;
}
