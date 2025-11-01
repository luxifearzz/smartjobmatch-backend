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
  @ApiOperation({ summary: 'สร้างโปรไฟล์บริษัท (สำหรับ Employer/Admin)' })
  @ApiResponse({ status: 201, description: 'สร้างบริษัทสำเร็จ' })
  @ApiResponse({ status: 409, description: 'ผู้ใช้นี้มีบริษัทอยู่แล้ว' })
  create(
    @Req() req: Request & { user: UserJwtDto },
    @Body() createCompanyDto: CreateCompanyDto,
  ) {
    return this.companiesService.create(req.user.sub, createCompanyDto);
  }

  @Get()
  @ApiOperation({ summary: 'ดึงข้อมูลบริษัททั้งหมด (Public)' })
  findAll() {
    return this.companiesService.findAll();
  }

  @Get('my')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EMPLOYER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'ดึงข้อมูลบริษัทของฉัน' })
  findMyCompany(@Req() req: Request & { user: UserJwtDto }) {
    return this.companiesService.findMyCompany(req.user.sub);
  }

  @Get(':id')
  @ApiOperation({ summary: 'ดึงข้อมูลบริษัทด้วย ID (Public)' })
  findOne(@Param('id') id: string) {
    return this.companiesService.findOne(id);
  }

  @Patch('my')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EMPLOYER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'อัปเดตข้อมูลบริษัทของฉัน' })
  updateMyCompany(
    @Req() req: Request & { user: UserJwtDto },
    @Body() updateCompanyDto: UpdateCompanyDto,
  ) {
    return this.companiesService.updateMyCompany(
      req.user.sub,
      updateCompanyDto,
    );
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EMPLOYER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'ลบบริษัท (สำหรับ Admin เท่านั้น)' })
  remove(@Param('id') id: string) {
    return this.companiesService.remove(id);
  }
}
