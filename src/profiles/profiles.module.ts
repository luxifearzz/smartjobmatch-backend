import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { ProfilesController } from './profiles.controller';
import { ProfilesService } from './profiles.service';
import { JobRecommendationsModule } from 'src/job-recommendations/job-recommendations.module';
import { ProfileBackgroundsService } from './profile-backgrounds.service';

@Module({
  imports: [PrismaModule, JobRecommendationsModule],
  controllers: [ProfilesController],
  providers: [ProfilesService, ProfileBackgroundsService],
  exports: [ProfilesService],
})
export class ProfilesModule {}
