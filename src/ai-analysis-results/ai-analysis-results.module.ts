import { Module } from '@nestjs/common';
import { AiAnalysisResultsService } from './ai-analysis-results.service';
import { AiAnalysisResultsController } from './ai-analysis-results.controller';
import { PrismaModule } from 'src/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [AiAnalysisResultsController],
  providers: [AiAnalysisResultsService],
  exports: [AiAnalysisResultsService],
})
export class AiAnalysisResultsModule {}
