import {
  Body,
  Controller,
  Delete,
  FileTypeValidator,
  Get,
  MaxFileSizeValidator,
  Param,
  ParseFilePipe,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UserRole } from '@prisma/client';
import * as fs from 'fs'; // เพิ่มการ import fs สำหรับอ่านไฟล์
import { diskStorage } from 'multer';
import { extname } from 'path';
import { AiService } from 'src/ai/ai.service';
import { ResumeDto } from 'src/ai/dto/resume.dto';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UserJwtDto } from 'src/auth/dto/user-jwt.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { JobRecommendationsService } from 'src/job-recommendations/job-recommendations.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfilesService } from './profiles.service';
import { ApiBearerAuth } from '@nestjs/swagger';

@Controller('profiles')
@ApiBearerAuth()
export class ProfilesController {
  constructor(
    private readonly profilesService: ProfilesService,
    private readonly aiService: AiService,
    private readonly jobRecommendationsService: JobRecommendationsService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  @UseInterceptors(
    FileInterceptor('file', {
      // 1. ตั้งค่าให้บันทึกไฟล์ลง Local Static Assets
      storage: diskStorage({
        destination: './uploads',
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(null, `${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  async uploadResume(
    @Req() req: Request & { user: UserJwtDto },
    @UploadedFile(
      // 2. ใช้ ParseFilePipe ตรวจสอบชนิดไฟล์และขนาด (เช่น ไม่เกิน 5MB)
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }),
          new FileTypeValidator({
            fileType: 'application/pdf',
            skipMagicNumbersValidation: true,
          }),
        ],
        fileIsRequired: true, // ทดแทน if (!file) ได้เลย จะ throw 400 ให้อัตโนมัติ
      }),
    )
    file: Express.Multer.File,
  ): Promise<any> {
    // 3. อ่านไฟล์จาก Disk เพื่อแปลงเป็น Buffer ส่งให้ AI Service
    // หมายเหตุ: เมื่อใช้ diskStorage ตัว file.buffer จะเป็น undefined เราจึงต้องอ่านจาก file.path แทน
    const fileBuffer = fs.readFileSync(file.path);

    // 4. สกัดข้อความด้วย AI
    const extractedText = await this.aiService.extractTextFromFile(fileBuffer);

    // Extract structured information from the text
    const jsonFromAi: ResumeDto = await this.aiService.extractResumeInfo({
      rawText: extractedText,
    });

    const profile = await this.profilesService.create(
      req.user.sub,
      file.filename,
      extractedText,
      jsonFromAi,
    );

    await this.jobRecommendationsService.recommendJobsFullSystem(req.user.sub);

    return profile;
  }

  // @Post()
  // @UseGuards(JwtAuthGuard, RolesGuard)
  // @Roles(UserRole.APPLICANT)
  // create(
  //   @Req() req: Request & { user: UserJwtDto },
  //   @Body() createProfileDto: CreateProfileDto,
  // ) {
  //   return this.profilesService.create(req.user.sub, createProfileDto);
  // }

  @Patch(':id/is-searchable')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  setIsSearchable(
    @Req() req: Request & { user: UserJwtDto },
    @Param('id') id: string,
    @Body() isSearchable: { isSearchable: boolean },
  ) {
    return this.profilesService.setIsSearchable(
      req.user.sub,
      id,
      isSearchable.isSearchable,
    );
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  findAll() {
    return this.profilesService.findAll();
  }

  @Get('/me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  findMy(@Req() req: Request & { user: UserJwtDto }) {
    return this.profilesService.findMy(req.user.sub);
  }

  @Patch()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  update(
    @Req() req: Request & { user: UserJwtDto },
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    return this.profilesService.update(req.user.sub, updateProfileDto);
  }

  // @Get(':id')
  // findOne(@Param('id') id: string) {
  //   return this.profilesService.findOne(id);
  // }

  // @Patch(':id')
  // update(@Param('id') id: string, @Body() updateProfileDto: UpdateProfileDto) {
  //   return this.profilesService.update(id, updateProfileDto);
  // }

  // @Delete(':id')
  // remove(@Param('id') id: string) {
  //   return this.profilesService.remove(id);
  // }
}
