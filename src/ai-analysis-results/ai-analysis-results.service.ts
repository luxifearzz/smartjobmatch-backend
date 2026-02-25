import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateAiAnalysisResultDto } from './dto/create-ai-analysis-result.dto';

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

  async createMany(aiAnalysisResults: CreateAiAnalysisResultDto[]) {
    try {
      return await this.prisma.aiAnalysisResult.createMany({
        data: aiAnalysisResults,
      });
    } catch (error) {
      console.error('Error creating aiAnalysisResults:', error);
      throw error;
    }
  }
}
