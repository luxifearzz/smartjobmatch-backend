import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UserRole } from '@prisma/client';
import { AiService } from 'src/ai/ai.service';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UserJwtDto } from 'src/auth/dto/user-jwt.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfilesService } from './profiles.service';
import { ResumeDto } from 'src/ai/dto/resume.dto';

@Controller('profiles')
export class ProfilesController {
  constructor(
    private readonly profilesService: ProfilesService,
    private readonly aiService: AiService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  @UseInterceptors(FileInterceptor('file'))
  async uploadResume(
    @Req() req: Request & { user: UserJwtDto },
    @UploadedFile() file: any,
  ): Promise<any> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    // Extract text from the uploaded file (treats all files as PDF)
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access
    const extractedText = await this.aiService.extractTextFromFile(file.buffer);

    // Extract structured information from the text
    const jsonFromAi: ResumeDto = await this.aiService.extractResumeInfo({
      rawText: extractedText,
    });

    return this.profilesService.create(
      req.user.sub,
      '',
      extractedText,
      jsonFromAi,
    );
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
    @Body() isSearchable: boolean,
  ) {
    return this.profilesService.setIsSearchable(req.user.sub, id, isSearchable);
  }

  @Get()
  findAll() {
    return this.profilesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.profilesService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateProfileDto: UpdateProfileDto) {
    return this.profilesService.update(id, updateProfileDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.profilesService.remove(id);
  }
}
