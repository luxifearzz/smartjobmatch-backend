import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserJwtDto } from 'src/auth/dto/user-jwt.dto';
import { OptionalJwtAuthGuard } from 'src/auth/guards/optional-jwt-auth.guard';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  findAll() {
    return this.usersService.findAll();
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMyDetails(@Req() req: Request & { user: UserJwtDto }) {
    return this.usersService.getUserDetailsById(req.user.sub);
  }

  @Patch()
  @UseGuards(JwtAuthGuard)
  update(
    @Req() req: Request & { user: UserJwtDto },
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.usersService.update(req.user.sub, updateUserDto);
  }

  @Get('me/bookmarked-and-applied-count')
  @UseGuards(OptionalJwtAuthGuard)
  getMyBookmarkedAndAppliedCount(@Req() req: Request & { user?: UserJwtDto }) {
    return this.usersService.getBookmarkedAndAppliedCount(req.user?.sub);
  }
}
