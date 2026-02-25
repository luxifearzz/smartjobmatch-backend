import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { AiService } from './ai.service';
import { AnalyzeJobMatchingDto } from './dto/analyze-job-matching.dto';
import ExtractResumeInfoDto from './dto/extract-resume-info.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { UserJwtDto } from 'src/auth/dto/user-jwt.dto';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('extract-resume-info')
  extractResumeInfo(@Body() extractResumeInfoDto: ExtractResumeInfoDto) {
    return this.aiService.extractResumeInfo(extractResumeInfoDto);
  }
}
