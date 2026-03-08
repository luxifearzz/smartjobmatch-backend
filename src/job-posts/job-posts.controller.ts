import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Request } from 'express';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UserJwtDto } from 'src/auth/dto/user-jwt.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from 'src/auth/guards/optional-jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { CreateJobPostDto } from './dto/create-job-post.dto';
import { UpdateJobPostDto } from './dto/update-job-post.dto';
import { JobPostsService } from './job-posts.service';
import { FindAllJobsDto } from './dto/find-all-jobs.dto';

@ApiTags('job-posts')
@Controller('job-posts')
export class JobPostsController {
  constructor(private readonly jobPostsService: JobPostsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.EMPLOYER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Create a new job post (for logged-in employers/admins)',
  })
  @ApiResponse({
    status: 201,
    description: 'Successfully created a new job post',
  })
  @ApiResponse({
    status: 403,
    description: 'You need to log in to create a new job post',
  })
  @ApiResponse({
    status: 404,
    description:
      'Cannot find the specified location, employment type, experience level, category, or skill',
  })
  create(
    @Req() req: Request & { user: UserJwtDto },
    @Body() createJobPostDto: CreateJobPostDto,
  ) {
    return this.jobPostsService.create(req.user.sub, createJobPostDto);
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Get all job posts with pagination' })
  @ApiQuery({ name: 'query', required: false })
  findAll(
    @Req() req: Request & { user?: UserJwtDto },
    @Query() queryDto: FindAllJobsDto,
  ) {
    return this.jobPostsService.findAll(req.user?.sub, queryDto);
  }

  @Get('my-company')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.EMPLOYER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all job posts for my company' })
  getMyCompanyJobPosts(@Req() req: Request & { user: UserJwtDto }) {
    return this.jobPostsService.getMyCompanyJobPosts(req.user.sub);
  }

  @Get('/aiMatchAnalysis')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Analyze job post for matching AI results' })
  analyzeJobMatching(
    @Req() req: Request & { user: UserJwtDto },
    @Query('jobId') jobId: string,
  ) {
    return this.jobPostsService.aiAnalyzeJobPost(req.user.sub, jobId);
  }

  @Get(':id/applications')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.EMPLOYER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all applications for a job post' })
  getApplications(
    @Req() req: Request & { user: UserJwtDto },
    @Param('id') id: string,
  ) {
    return this.jobPostsService.getApplicationsForJobPost(req.user.sub, id);
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get a job post by ID' })
  findOne(
    @Param('id') id: string,
    @Req() req: Request & { user?: UserJwtDto },
  ) {
    // User is optional - if authenticated, pass userId; otherwise undefined
    const userId = req.user?.sub;
    return this.jobPostsService.findOne(id, userId);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.EMPLOYER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a job post' })
  update(
    @Req() req: Request & { user: UserJwtDto },
    @Param('id') id: string,
    @Body() updateJobPostDto: UpdateJobPostDto,
  ) {
    return this.jobPostsService.update(req.user.sub, id, updateJobPostDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.EMPLOYER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a job post' })
  remove(@Req() req: Request & { user: UserJwtDto }, @Param('id') id: string) {
    return this.jobPostsService.remove(req.user.sub, id);
  }
}
