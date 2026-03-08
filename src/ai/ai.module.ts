import { Global, Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { AiController } from './ai.controller';
import { PdfModule } from '../pdf/pdf.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { CategoriesModule } from 'src/categories/categories.module';
import { AiAnalysisResultsModule } from 'src/ai-analysis-results/ai-analysis-results.module';
import { SnapshotsModule } from 'src/snapshots/snapshots.module';

@Global()
@Module({
  imports: [
    PdfModule,
    PrismaModule,
    CategoriesModule,
    AiAnalysisResultsModule,
    SnapshotsModule,
  ],
  controllers: [AiController],
  providers: [AiService],
  exports: [AiService],
})
export class AiModule {}
