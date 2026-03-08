import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Req,
  Query,
} from '@nestjs/common';
import { ApplicationsService } from './applications.service';
import { CreateApplicationDto } from './dto/create-application.dto';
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
import { FindAllApplicationsDto } from './dto/find-all-applications.dto';

@ApiTags('applications')
@Controller('applications')
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Apply for a job post' })
  @ApiResponse({
    status: 201,
    description: 'Application created successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request (already applied, job inactive, etc.)',
  })
  @ApiResponse({
    status: 404,
    description: 'Profile or job post not found',
  })
  create(
    @Req() req: Request & { user: UserJwtDto },
    @Body() createApplicationDto: CreateApplicationDto,
  ) {
    return this.applicationsService.create(req.user.sub, createApplicationDto);
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all applications for the current user' })
  getMyApplications(
    @Req() req: Request & { user: UserJwtDto },
    @Query() queryDto: FindAllApplicationsDto,
  ) {
    return this.applicationsService.getMyApplications(req.user.sub, queryDto);
  }
}
