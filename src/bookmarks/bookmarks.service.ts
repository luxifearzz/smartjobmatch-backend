import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateBookmarkDto } from './dto/create-bookmark.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';

@Injectable()
export class BookmarksService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, createBookmarkDto: CreateBookmarkDto) {
    try {
      return await this.prisma.bookmarkedJob.create({
        data: {
          userId,
          jobPostId: createBookmarkDto.jobPostId,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2003') {
          // foreign key error
          throw new BadRequestException('User or JobPost not found');
        }
        if (error.code === 'P2002') {
          // unique constraint
          throw new ConflictException('Bookmark already exists');
        }
      }
      throw error;
    }
  }

  async findMy(userId: string, query: PaginationQueryDto) {
    const { page = 1, limit = 10 } = query;

    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.bookmarkedJob.findMany({
        where: { userId },
        skip,
        take: limit,
        orderBy: { savedAt: 'desc' },
        include: {
          jobPost: true, // 👈 ดึงข้อมูลงานมาด้วย
        },
      }),
      this.prisma.bookmarkedJob.count({
        where: { userId },
      }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findMyOnlyIds(userId: string) {
    return await this.prisma.bookmarkedJob
      .findMany({
        where: { userId },
        select: { jobPostId: true },
      })
      .then((res) => res.map(({ jobPostId }) => jobPostId));
  }

  async remove(userId: string, jobPostId: string) {
    const result = await this.prisma.bookmarkedJob.deleteMany({
      where: { userId, jobPostId },
    });

    if (result.count === 0) {
      throw new NotFoundException('Bookmark not found');
    }

    return { message: 'Deleted successfully' };
  }
}
