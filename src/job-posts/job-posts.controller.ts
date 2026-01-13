import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
} from '@nestjs/common';
import { JobPostsService } from './job-posts.service';
import { CreateJobPostDto } from './dto/create-job-post.dto';
import { UpdateJobPostDto } from './dto/update-job-post.dto';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { UserJwtDto } from 'src/auth/dto/user-jwt.dto';
import { Request } from 'express';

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
  findAll() {
    return this.jobPostsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.jobPostsService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateJobPostDto: UpdateJobPostDto) {
    return this.jobPostsService.update(+id, updateJobPostDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.jobPostsService.remove(+id);
  }
}
