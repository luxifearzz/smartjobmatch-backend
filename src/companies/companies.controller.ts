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
import { CompaniesService } from './companies.service';
import { CreateCompanyDto } from './dto/create-company.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { AddUserToCompanyDto } from './dto/add-user-to-company.dto';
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

@ApiTags('companies')
@Controller('companies')
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.EMPLOYER, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a company (for Employer/Admin)' })
  @ApiResponse({ status: 201, description: 'Create company successfully' })
  @ApiResponse({
    status: 409,
    description: 'Company with the same name already exists',
  })
  create(
    @Req() req: Request & { user: UserJwtDto },
    @Body() createCompanyDto: CreateCompanyDto,
  ) {
    return this.companiesService.create(req.user.sub, createCompanyDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all companies (Public)' })
  findAll() {
    return this.companiesService.findAll();
  }

  @Get('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EMPLOYER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get my company' })
  findMyCompany(@Req() req: Request & { user: UserJwtDto }) {
    return this.companiesService.findMyCompany(req.user.sub);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EMPLOYER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update my company' })
  updateMyCompany(
    @Req() req: Request & { user: UserJwtDto },
    @Body() updateCompanyDto: UpdateCompanyDto,
  ) {
    return this.companiesService.updateMyCompany(
      req.user.sub,
      updateCompanyDto,
    );
  }

  @Delete('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EMPLOYER)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Delete user's company (owner only)" })
  deleteMy(@Req() req: Request & { user: UserJwtDto }) {
    return this.companiesService.deleteMyCompany(req.user.sub);
  }

  @Post('members')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EMPLOYER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add user to company' })
  @ApiResponse({
    status: 201,
    description: 'Add user to company successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'You must be in the company to add users',
  })
  @ApiResponse({
    status: 404,
    description: 'User not found',
  })
  @ApiResponse({
    status: 409,
    description: 'User is already in the company',
  })
  addUserToCompany(
    @Req() req: Request & { user: UserJwtDto },
    @Body() addUserToCompanyDto: AddUserToCompanyDto,
  ) {
    return this.companiesService.addUserToCompany(
      req.user.sub,
      addUserToCompanyDto,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get company by ID (Public)' })
  findOne(@Param('id') id: string) {
    return this.companiesService.findOne(id);
  }
}
