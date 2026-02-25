import { PartialType } from '@nestjs/swagger';
import { CreateAiAnalysisResultDto } from './create-ai-analysis-result.dto';

export class UpdateAiAnalysisResultDto extends PartialType(CreateAiAnalysisResultDto) {}
