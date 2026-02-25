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

@ApiTags('job-posts')
@Controller('job-posts')
export class JobPostsController {
  constructor(private readonly jobPostsService: JobPostsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.EMPLOYER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'สร้างประกาศงานใหม่ (สำหรับ Employer/Admin ที่อยู่ในบริษัท)',
  })
  @ApiResponse({
    status: 201,
    description: 'สร้างประกาศงานสำเร็จ',
  })
  @ApiResponse({
    status: 403,
    description: 'คุณต้องอยู่ในบริษัทก่อนจึงจะสามารถสร้างประกาศงานได้',
  })
  @ApiResponse({
    status: 404,
    description:
      'ไม่พบข้อมูลที่ระบุ (location, employmentType, experienceLevel, category, หรือ skill)',
  })
  create(
    @Req() req: Request & { user: UserJwtDto },
    @Body() createJobPostDto: CreateJobPostDto,
  ) {
    return this.jobPostsService.create(req.user.sub, createJobPostDto);
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  findAll(
    @Req() req: Request & { user?: UserJwtDto },
    @Query('query') query?: string,
  ) {
    return this.jobPostsService.findAll(req.user?.sub, query);
  }

  @Get('my-company')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.EMPLOYER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'ดึงประกาศงานทั้งหมดของบริษัทของฉัน' })
  getMyCompanyJobPosts(@Req() req: Request & { user: UserJwtDto }) {
    return this.jobPostsService.getMyCompanyJobPosts(req.user.sub);
  }

  @Get('/aiMatchAnalysis')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  @ApiBearerAuth()
  @ApiOperation({ summary: '' })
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
  @ApiOperation({ summary: 'ดึงรายชื่อผู้สมัครงานของประกาศงาน' })
  getApplications(
    @Req() req: Request & { user: UserJwtDto },
    @Param('id') id: string,
  ) {
    return this.jobPostsService.getApplicationsForJobPost(req.user.sub, id);
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'ดึงข้อมูลประกาศงานด้วย ID' })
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
  @ApiOperation({ summary: 'อัปเดตประกาศงาน' })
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
  @ApiOperation({ summary: 'ลบประกาศงาน' })
  remove(@Req() req: Request & { user: UserJwtDto }, @Param('id') id: string) {
    return this.jobPostsService.remove(req.user.sub, id);
  }
}
