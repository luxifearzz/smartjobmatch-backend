import { Body, Controller, Post } from '@nestjs/common';
import { AiService } from './ai.service';
import { AnalyzeJobMatchingDto } from './dto/analyze-job-matching.dto';
import ExtractResumeInfoDto from './dto/extract-resume-info.dto';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('extract-resume-info')
  extractResumeInfo(@Body() extractResumeInfoDto: ExtractResumeInfoDto) {
    return this.aiService.extractResumeInfo(extractResumeInfoDto);
  }

  @Post('analyze-job-matching')
  analyzeJobMatching(@Body() analyzeJobMatchingDto: AnalyzeJobMatchingDto) {
    return this.aiService.analyzeJobMatching(analyzeJobMatchingDto);
  }
}
