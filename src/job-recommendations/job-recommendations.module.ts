import { Module } from '@nestjs/common';
import { JobRecommendationsService } from './job-recommendations.service';
import { JobRecommendationsController } from './job-recommendations.controller';
import { AiModule } from 'src/ai/ai.module';
import { PrismaModule } from 'src/prisma/prisma.module';

@Module({
  imports: [AiModule, PrismaModule],
  controllers: [JobRecommendationsController],
  providers: [JobRecommendationsService],
  exports: [JobRecommendationsService],
})
export class JobRecommendationsModule {}
