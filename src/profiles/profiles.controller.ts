import {
  Body,
  Controller,
  FileTypeValidator,
  Get,
  MaxFileSizeValidator,
  NotFoundException,
  Param,
  ParseFilePipe,
  Patch,
  Post,
  Put,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import * as fs from 'fs'; // เพิ่มการ import fs สำหรับอ่านไฟล์
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { AiService } from 'src/ai/ai.service';
import { ResumeDto } from 'src/ai/dto/resume.dto';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UserJwtDto } from 'src/auth/dto/user-jwt.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { JobRecommendationsService } from 'src/job-recommendations/job-recommendations.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateEducationListDto } from './dto/create-education-list.dto';
import { CreateExperienceListDto } from './dto/create-experience-list.dto';
import { CreateSkillsDto } from './dto/create-skills.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfileBackgroundsService } from './profile-backgrounds.service';
import { ProfilesService } from './profiles.service';

@Controller('profiles')
@ApiBearerAuth()
@ApiTags('profiles')
export class ProfilesController {
  constructor(
    private readonly profilesService: ProfilesService,
    private readonly profileBackgroundsService: ProfileBackgroundsService,
    private readonly aiService: AiService,
    private readonly jobRecommendationsService: JobRecommendationsService,
    private readonly prisma: PrismaService,
  ) {}

  private cleaningString(str: string) {
    return str
      .replace(/[^\x20-\x7E\u0E00-\u0E7F\n\r\t]/g, '') // 1. กำจัดอักขระที่ไม่สามารถแสดงผลได้ (ขยะจาก PDF)
      .replace(/\s+/g, ' ') // 2. ยุบช่องว่างและการขึ้นบรรทัดใหม่ที่ซ้ำซ้อน
      .trim(); // 3. ตัดช่องว่างส่วนเกินหน้าและหลัง
  }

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
    const cleanedText = this.cleaningString(extractedText);

    // Extract structured information from the text
    const jsonFromAi: ResumeDto = await this.aiService.extractResumeInfo({
      rawText: cleanedText,
    });

    const profile = await this.profilesService.create(
      req.user.sub,
      file.filename,
      file.originalname,
      file.path,
      cleanedText,
      jsonFromAi,
    );

    await this.jobRecommendationsService.recommendJobsFullSystem(req.user.sub);

    return profile;
  }

  @ApiOperation({ summary: 'Upload Resume Only (not extracted or analyzed)' })
  @Post('resume')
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
  async uploadResumeOnly(
    @Req() req: Request & { user: UserJwtDto },
    @UploadedFile(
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
    return await this.profilesService.uploadResumeOnly(
      req.user.sub,
      file.filename,
      file.originalname,
      file.path,
    );
  }

  @ApiOperation({
    summary: 'Autofill Resume data stored in database to user profile',
  })
  @Post('autofill')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  async autofill(@Req() req: Request & { user: UserJwtDto }) {
    const userId = req.user.sub;

    const profileInfo = await this.prisma.profile.findFirstOrThrow({
      where: { userId },
      select: { resumeUrl: true, resumeFileName: true, resumeFilePath: true },
    });

    if (!profileInfo) {
      throw new NotFoundException('Profile not found.');
    }
    if (
      !profileInfo.resumeUrl ||
      !profileInfo.resumeFileName ||
      !profileInfo.resumeFilePath
    ) {
      throw new NotFoundException('Resume not found.');
    }

    const fileBuffer = fs.readFileSync(profileInfo.resumeFilePath);

    const extractedText = await this.aiService.extractTextFromFile(fileBuffer);
    const cleanedText = this.cleaningString(extractedText);

    const jsonFromAi: ResumeDto = await this.aiService.extractResumeInfo({
      rawText: cleanedText,
    });

    return await this.profilesService.create(
      userId,
      profileInfo.resumeUrl,
      profileInfo.resumeFileName,
      profileInfo.resumeFilePath,
      cleanedText,
      jsonFromAi,
    );
  }

  @ApiOperation({
    summary: 'Analyze profile data stored in DB and recommend jobs',
  })
  @Get('analyze-resume')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  async analyzeResume(@Req() req: Request & { user: UserJwtDto }) {
    return await this.jobRecommendationsService.recommendJobsFullSystem(
      req.user.sub,
    );
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  findAll() {
    return this.profilesService.findAll();
  }

  @Get('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  findMy(@Req() req: Request & { user: UserJwtDto }) {
    return this.profilesService.findMy(req.user.sub);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  @ApiBody({ type: UpdateProfileDto })
  updateMy(
    @Req() req: Request & { user: UserJwtDto },
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    return this.profilesService.update(req.user.sub, updateProfileDto);
  }

  @Post('me/profile-picture')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  @ApiOperation({
    summary: 'Upload profile picture (stored under uploads/profile-pictures)',
  })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (req, file, cb) => {
          const dir = join(process.cwd(), 'uploads', 'profile-pictures');
          fs.mkdirSync(dir, { recursive: true });
          cb(null, dir);
        },
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(null, `${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  async uploadProfilePicture(
    @Req() req: Request & { user: UserJwtDto },
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 2 * 1024 * 1024 }),
          new FileTypeValidator({
            fileType: /^image\/(jpeg|png|webp|gif)$/,
            skipMagicNumbersValidation: true,
          }),
        ],
        fileIsRequired: true,
      }),
    )
    file: Express.Multer.File,
  ) {
    return this.profilesService.setProfilePictureFromUpload(req.user.sub, file);
  }

  @Put('me/educations')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  @ApiBody({ type: CreateEducationListDto })
  @ApiOperation({ summary: 'Replace education data with new data' })
  replaceEducationData(
    @Req() req: Request & { user: UserJwtDto },
    @Body() educationDataDtos: CreateEducationListDto,
  ) {
    return this.profileBackgroundsService.replaceEducationData(
      req.user.sub,
      educationDataDtos,
    );
  }

  @Put('me/experiences')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  @ApiBody({ type: CreateExperienceListDto })
  @ApiOperation({ summary: 'Replace experience data with new data' })
  replaceExperienceData(
    @Req() req: Request & { user: UserJwtDto },
    @Body() experienceDataDtos: CreateExperienceListDto,
  ) {
    return this.profileBackgroundsService.replaceExperienceData(
      req.user.sub,
      experienceDataDtos,
    );
  }

  @Put('me/skills')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  @ApiBody({ type: CreateSkillsDto })
  @ApiOperation({ summary: 'Replace skill data with new data' })
  replaceSkillData(
    @Req() req: Request & { user: UserJwtDto },
    @Body() skillDataDtos: CreateSkillsDto,
  ) {
    return this.profileBackgroundsService.replaceSkillData(
      req.user.sub,
      skillDataDtos,
    );
  }

  @Patch('me/is-searchable')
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
