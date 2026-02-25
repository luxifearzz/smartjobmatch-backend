import { PartialType } from '@nestjs/swagger';
import { CreateCandidateRecommendationDto } from './create-candidate-recommendation.dto';

export class UpdateCandidateRecommendationDto extends PartialType(CreateCandidateRecommendationDto) {}
