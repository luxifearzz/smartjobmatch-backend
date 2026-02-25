import { Module } from '@nestjs/common';
import { AiModule } from 'src/ai/ai.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { SnapshotsModule } from 'src/snapshots/snapshots.module';
import { CandidateRecommendationsController } from './candidate-recommendations.controller';
import { CandidateRecommendationsService } from './candidate-recommendations.service';

@Module({
  imports: [PrismaModule, AiModule, SnapshotsModule],
  controllers: [CandidateRecommendationsController],
  providers: [CandidateRecommendationsService],
})
export class CandidateRecommendationsModule {}
