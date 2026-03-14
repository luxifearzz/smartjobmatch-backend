import { Injectable } from '@nestjs/common';
import { Month, WorkplaceType } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class EnumsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllCategories() {
    return this.prisma.category.findMany({
      select: {
        id: true,
        name: true,
      },
    });
  }

  findAllWorkplaceTypes() {
    return { WorkplaceTypes: Object.values(WorkplaceType) };
  }

  async findAllDegreeLevel() {
    return this.prisma.degreeLevel.findMany({});
  }

  findAllMonths() {
    return { months: Object.values(Month) };
  }
}
