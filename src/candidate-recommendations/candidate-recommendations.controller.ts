import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { CandidateRecommendationsService } from './candidate-recommendations.service';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UserJwtDto } from 'src/auth/dto/user-jwt.dto';
import { ApiBearerAuth } from '@nestjs/swagger';

@ApiBearerAuth()
@Controller('candidate-recommendations')
export class CandidateRecommendationsController {
  constructor(
    private readonly candidateRecommendationsService: CandidateRecommendationsService,
  ) {}

  @Get(':jobId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYER')
  async getRecommendations(
    @Req() req: Request & { user: UserJwtDto },
    @Param('jobId') jobId: string,
  ) {
    return await this.candidateRecommendationsService.recommendCandidateForJobPost(
      req.user.sub,
      jobId,
    );
  }
}
