import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { UpdateEducationDto } from './dto/update-education.dto';
import { Prisma } from '@prisma/client';
import { CreateEducationDto } from './dto/create-education.dto';

@Injectable()
export class EducationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateEducationDto) {
    // 1️⃣ หา profile จาก userId
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException('Profile not found');
    }

    // 2️⃣ validate degreeLevel
    const degree = await this.prisma.degreeLevel.findUnique({
      where: { name: dto.degreeLevel.trim() },
    });

    if (!degree) {
      throw new BadRequestException('Invalid degree level');
    }

    // 3️⃣ create
    return this.prisma.education.create({
      data: {
        profile: {
          connect: { id: profile.id },
        },
        degreeLevel: {
          connect: { id: degree.id },
        },

        university: dto.university,
        fieldOfStudy: dto.fieldOfStudy,
        degreeName: dto.degreeName,
        startMonth: dto.startMonth,
        graduationMonth: dto.graduationMonth,
        startYear: dto.startYear == null ? null : parseInt(dto.startYear),
        graduationYear:
          dto.graduationYear == null ? null : parseInt(dto.graduationYear),
        gpa: dto.gpa == null ? null : new Prisma.Decimal(dto.gpa),
      },
    });
  }

  async updateEducation(
    userId: string,
    educationId: string,
    dto: UpdateEducationDto,
  ) {
    const education = await this.prisma.education.findFirst({
      where: {
        id: educationId,
        profile: { userId },
      },
    });

    if (!education) {
      throw new NotFoundException('Education not found');
    }

    let degreeLevel:
      | Prisma.DegreeLevelUpdateOneRequiredWithoutEducationsNestedInput
      | undefined;

    if (dto.degreeLevel?.trim()) {
      const degree = await this.prisma.degreeLevel.findUnique({
        where: { name: dto.degreeLevel.trim() },
      });

      if (!degree) {
        throw new BadRequestException('Invalid degree level');
      }

      degreeLevel = {
        connect: { id: degree.id },
      };
    }

    const data: Prisma.EducationUpdateInput = {
      university: dto.university ?? undefined,
      fieldOfStudy: dto.fieldOfStudy ?? undefined,
      degreeName: dto.degreeName ?? undefined,
      startMonth: dto.startMonth ?? undefined,
      graduationMonth: dto.graduationMonth ?? undefined,
      degreeLevel,
    };

    if (dto.startYear !== undefined) {
      data.startYear = dto.startYear === null ? null : parseInt(dto.startYear);
    }

    if (dto.graduationYear !== undefined) {
      data.graduationYear =
        dto.graduationYear === null ? null : parseInt(dto.graduationYear);
    }

    if (dto.gpa !== undefined) {
      data.gpa = dto.gpa === null ? null : new Prisma.Decimal(dto.gpa);
    }

    return this.prisma.education.update({
      where: { id: educationId },
      data,
    });
  }

  async replaceEducationData(userId: string, dtos: CreateEducationDto[]) {
    try {
      return this.prisma.$transaction(async (tx) => {
        const [_, degreeLevel, profileId] = await Promise.all([
          tx.education.deleteMany({
            where: { profile: { userId } },
          }),
          tx.degreeLevel.findMany({
            where: {
              name: {
                in: dtos.map((item) => item.degreeLevel.trim()),
              },
            },
            select: {
              id: true,
              name: true,
            },
          }),
          tx.profile.findUniqueOrThrow({
            where: { userId },
            select: {
              id: true,
            },
          }),
        ]);

        const degreeLevelMap = new Map<string, string>(
          degreeLevel.map((item) => [item.name, item.id]),
        );

        return tx.education.createMany({
          data: dtos.map((item) => ({
            profileId: profileId.id,
            degreeLevelId: degreeLevelMap.get(item.degreeLevel.trim())!,
            university: item.university,
            fieldOfStudy: item.fieldOfStudy,
            degreeName: item.degreeName,
            startMonth: item.startMonth,
            graduationMonth: item.graduationMonth,
            startYear: item.startYear == null ? null : parseInt(item.startYear),
            graduationYear:
              item.graduationYear == null
                ? null
                : parseInt(item.graduationYear),
            gpa: item.gpa == null ? null : new Prisma.Decimal(item.gpa),
          })),
        });
      });
    } catch (error) {
      throw new InternalServerErrorException(error);
    }
  }
}
