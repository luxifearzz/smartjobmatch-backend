import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { JobRecommendationsService } from './job-recommendations.service';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { UserJwtDto } from 'src/auth/dto/user-jwt.dto';

@Controller('job-recommendations')
export class JobRecommendationsController {
  constructor(
    private readonly jobRecommendationsService: JobRecommendationsService,
  ) {}

  @Get('recommendations')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  async getRecommendations(@Req() req: Request & { user: UserJwtDto }) {
    return this.jobRecommendationsService.recommendJobsFullSystem(req.user.sub);
  }
  //   @Post()
  //   create(@Body() createJobRecommendationDto: CreateJobRecommendationDto) {
  //     return this.jobRecommendationsService.create(createJobRecommendationDto);
  //   }
  //   @Get()
  //   findAll() {
  //     return this.jobRecommendationsService.findAll();
  //   }
  //   @Get(':id')
  //   findOne(@Param('id') id: string) {
  //     return this.jobRecommendationsService.findOne(+id);
  //   }
  //   @Patch(':id')
  //   update(@Param('id') id: string, @Body() updateJobRecommendationDto: UpdateJobRecommendationDto) {
  //     return this.jobRecommendationsService.update(+id, updateJobRecommendationDto);
  //   }
  //   @Delete(':id')
  //   remove(@Param('id') id: string) {
  //     return this.jobRecommendationsService.remove(+id);
  //   }
}
