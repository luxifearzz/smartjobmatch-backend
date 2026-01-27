import {
  Controller,
  Post,
  Body,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AiService } from './ai.service';
import ExtractResumeInfoDto from './dto/extract-resume-info.dto';
import AnalyzeJobMatchingDto from './dto/analyze-job-matching.dto';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('extract-resume-info')
  extractResumeInfo(@Body() extractResumeInfoDto: ExtractResumeInfoDto) {
    return this.aiService.extractResumeInfo(extractResumeInfoDto);
  }

  @Post('extract-resume-info-from-file')
  @UseInterceptors(FileInterceptor('file'))
  async extractResumeInfoFromFile(@UploadedFile() file: any): Promise<any> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    // Extract text from the uploaded file (treats all files as PDF)
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access
    const extractedText = await this.aiService.extractTextFromFile(file.buffer);

    // Extract structured information from the text
    return this.aiService.extractResumeInfo({ rawText: extractedText });
  }

  @Post('analyze-job-matching')
  analyzeJobMatching(@Body() analyzeJobMatchingDto: AnalyzeJobMatchingDto) {
    return this.aiService.analyzeJobMatching(analyzeJobMatchingDto);
  }
}
