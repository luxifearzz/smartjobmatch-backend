import { Body, Controller, Post } from '@nestjs/common';
import { AiService } from './ai.service';
import ExtractResumeInfoDto from './dto/extract-resume-info.dto';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('extract-resume-info')
  extractResumeInfo(@Body() extractResumeInfoDto: ExtractResumeInfoDto) {
    return this.aiService.extractResumeInfo(extractResumeInfoDto);
  }
}
