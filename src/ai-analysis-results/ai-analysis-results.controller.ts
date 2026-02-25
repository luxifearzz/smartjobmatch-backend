import { Controller } from '@nestjs/common';
import { AiAnalysisResultsService } from './ai-analysis-results.service';

@Controller('ai-analysis-results')
export class AiAnalysisResultsController {
  constructor(
    private readonly aiAnalysisResultsService: AiAnalysisResultsService,
  ) {}
}
