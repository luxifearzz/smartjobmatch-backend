import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { JobPostsModule } from './job-posts/job-posts.module';
import { AuthModule } from './auth/auth.module';
import { ConfigModule } from '@nestjs/config';
import { UsersModule } from './users/users.module';
import { CompaniesModule } from './companies/companies.module';
import { AiModule } from './ai/ai.module';
import { ProfilesModule } from './profiles/profiles.module';
import { ApplicationsModule } from './applications/applications.module';
import { LoggerMiddleware } from './middlewares/logger.middleware';
import { JobRecommendationsModule } from './job-recommendations/job-recommendations.module';
import { EnumsModule } from './enums/enums.module';
import { AiAnalysisResultsModule } from './ai-analysis-results/ai-analysis-results.module';
import { CandidateRecommendationsModule } from './candidate-recommendations/candidate-recommendations.module';
import { SnapshotsModule } from './snapshots/snapshots.module';
import { BookmarksModule } from './bookmarks/bookmarks.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    PrismaModule,
    JobPostsModule,
    AuthModule,
    UsersModule,
    CompaniesModule,
    AiModule,
    ProfilesModule,
    ApplicationsModule,
    JobRecommendationsModule,
    EnumsModule,
    AiAnalysisResultsModule,
    CandidateRecommendationsModule,
    SnapshotsModule,
    BookmarksModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('*');
  }
}
