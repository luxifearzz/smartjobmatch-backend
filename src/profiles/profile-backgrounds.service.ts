import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateEducationListDto } from './dto/create-education-list.dto';
import { CreateExperienceListDto } from './dto/create-experience-list.dto';
import { CreateSkillsDto } from './dto/create-skills.dto';

@Injectable()
export class ProfileBackgroundsService {
  constructor(private readonly prisma: PrismaService) {}

  async replaceEducationData(userId: string, listDto: CreateEducationListDto) {
    try {
      const dtos = listDto.educations;

      return this.prisma.$transaction(async (tx) => {
        const [_, degreeLevel, profileId] = await Promise.all([
          tx.education.deleteMany({
            where: { profile: { userId } },
          }),
          tx.degreeLevel.findMany({
            where: {
              code: {
                in: dtos.map((item) => item.degreeLevelCode.trim()),
              },
            },
            select: {
              id: true,
              code: true,
            },
          }),
          tx.profile.update({
            where: { userId },
            data: { updatedAt: new Date() },
            select: {
              id: true,
            },
          }),
        ]);

        const degreeLevelMap = new Map<string, string>(
          degreeLevel.map((item) => [item.code, item.id]),
        );

        return tx.education.createMany({
          data: dtos.map((item) => ({
            profileId: profileId.id,
            degreeLevelId: degreeLevelMap.get(item.degreeLevelCode.trim())!,
            university: item.university,
            fieldOfStudy: item.fieldOfStudy,
            degreeName: item.degreeName,
            startMonth: item.startMonth,
            isCurrent: item.isCurrent,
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
    } catch (_) {
      throw new BadRequestException('Invalid request body data');
    }
  }

  async replaceExperienceData(
    userId: string,
    listDto: CreateExperienceListDto,
  ) {
    try {
      const dtos = listDto.experiences;
      return this.prisma.$transaction(async (tx) => {
        const [_, profileId] = await Promise.all([
          tx.experience.deleteMany({
            where: { profile: { userId } },
          }),
          tx.profile.update({
            where: { userId },
            data: { updatedAt: new Date() },
            select: {
              id: true,
            },
          }),
        ]);

        return tx.experience.createMany({
          data: dtos.map((item) => ({
            jobTitle: item.jobTitle,
            companyName: item.companyName,
            summary: item.summary,
            descriptions: item.descriptions ?? [],
            startDate: item.startDate ? new Date(item.startDate) : null,
            endDate: item.endDate ? new Date(item.endDate) : null,
            isCurrent: item.isCurrent,
            profileId: profileId.id,
          })),
        });
      });
    } catch (_) {
      throw new BadRequestException('Invalid request body data');
    }
  }

  async replaceSkillData(userId: string, listDto: CreateSkillsDto) {
    try {
      const dtos = listDto.skills;
      return this.prisma.$transaction(async (tx) => {
        const [_, profileId, skills] = await Promise.all([
          tx.profileSkill.deleteMany({
            where: { profile: { userId } },
          }),
          tx.profile.update({
            where: { userId },
            data: { updatedAt: new Date() },
            select: {
              id: true,
            },
          }),
          Promise.all(
            dtos.map((item) =>
              tx.skill.upsert({
                where: { name: item },
                create: { name: item },
                update: {},
                select: {
                  id: true,
                  name: true,
                },
              }),
            ),
          ),
        ]);

        const skillNameIdMap = new Map<string, string>(
          skills.map((item) => [item.name, item.id]),
        );

        return tx.profileSkill.createMany({
          data: dtos.map((item) => ({
            profileId: profileId.id,
            skillId: skillNameIdMap.get(item)!,
          })),
        });
      });
    } catch (_) {
      throw new BadRequestException('Invalid request body data');
    }
  }
}
