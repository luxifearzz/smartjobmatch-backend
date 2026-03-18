import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UserJwtDto } from 'src/auth/dto/user-jwt.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { BookmarksService } from './bookmarks.service';
import { CreateBookmarkDto } from './dto/create-bookmark.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';

@ApiTags('Bookmarks')
@ApiBearerAuth()
@Controller('bookmarks')
export class BookmarksController {
  constructor(private readonly bookmarksService: BookmarksService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('APPLICANT')
  create(
    @Req() req: Request & { user: UserJwtDto },
    @Body() createBookmarkDto: CreateBookmarkDto,
  ) {
    return this.bookmarksService.create(req.user.sub, createBookmarkDto);
  }

  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  @ApiResponse({
    status: 200,
    description: 'Paginated bookmarks',
  })
  @Get('/me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('APPLICANT')
  findMy(
    @Req() req: Request & { user: UserJwtDto },
    @Query() query: PaginationQueryDto,
  ) {
    return this.bookmarksService.findMy(req.user.sub, query);
  }

  @ApiResponse({
    status: 200,
    description: 'List of bookmarked job post ids',
  })
  @Get('/me/ids')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('APPLICANT')
  findMyOnlyIds(@Req() req: Request & { user: UserJwtDto }) {
    return this.bookmarksService.findMyOnlyIds(req.user.sub);
  }

  @Delete(':jobPostId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('APPLICANT')
  remove(
    @Req() req: Request & { user: UserJwtDto },
    @Param('jobPostId') jobPostId: string,
  ) {
    return this.bookmarksService.remove(req.user.sub, jobPostId);
  }
}
