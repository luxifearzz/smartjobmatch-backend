import { Injectable } from '@nestjs/common';
import { CreateAiAnalysisResultDto } from './dto/create-ai-analysis-result.dto';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class AiAnalysisResultsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createAiAnalysisResultDto: CreateAiAnalysisResultDto) {
    try {
      return await this.prisma.aiAnalysisResult.create({
        data: createAiAnalysisResultDto,
      });
    } catch (error) {
      console.error('Error creating aiAnalysisResult:', error);
      throw error;
    }
  }
}
