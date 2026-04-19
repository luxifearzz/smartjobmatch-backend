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

  async findMy(userId: string, queryParams: PaginationQueryDto) {
    const { query, page = 1, limit = 10 } = queryParams;
    const tokens = query?.toLowerCase().split(' ').filter(Boolean);

    const skip = (page - 1) * limit;

    const profile = await this.prisma.profile.findUnique({
      where: { userId },
    });

    const [data, total] = await Promise.all([
      this.prisma.bookmarkedJob.findMany({
        where: {
          userId,
          jobPost: {
            isActive: true,
            applications: {
              none: {
                profile: {
                  userId,
                },
              },
            },
            ...(tokens &&
              tokens.length > 0 && {
                OR: [
                  ...tokens.map(
                    (token): Prisma.JobPostWhereInput => ({
                      title: {
                        contains: token,
                        mode: Prisma.QueryMode.insensitive,
                      },
                    }),
                  ),
                  {
                    category: {
                      keywords: {
                        hasSome: tokens,
                      },
                    },
                  } as Prisma.JobPostWhereInput,
                ],
              }),
          },
        },
        skip,
        take: limit,
        orderBy: { savedAt: 'desc' },
        include: {
          jobPost: {
            include: {
              company: {
                select: {
                  name: true,
                },
              },
              location: true,
              aiAnalysisResults: {
                where: {
                  profile: {
                    userId,
                  },
                  ...(profile && {
                    createdAt: { gte: profile.updatedAt },
                    resumeUrlUsed: profile.resumeUrl,
                  }),
                },
                orderBy: { createdAt: 'desc' },
                take: 1,
              },
            },
          }, // 👈 ดึงข้อมูลงานมาด้วย
        },
      }),
      this.prisma.bookmarkedJob.count({
        where: { userId },
      }),
    ]);

    const simplifiedData = data.map((bookmark) => bookmark.jobPost);

    return {
      data: simplifiedData,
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
