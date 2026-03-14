import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { CategoriesResponseDto } from './dto/categories-response.dto';
import { EnumsService } from './enums.service';

@Controller('enums')
export class EnumsController {
  constructor(private readonly enumsService: EnumsService) {}

  @ApiOperation({ summary: 'Get all categories' })
  @ApiOkResponse({ type: [CategoriesResponseDto] })
  @Get('categories')
  findAllCategories() {
    return this.enumsService.findAllCategories();
  }

  @ApiOperation({ summary: 'Get all workplace types' })
  @Get('workplace-types')
  findAllWorkplaceTypes() {
    return this.enumsService.findAllWorkplaceTypes();
  }

  @ApiOperation({ summary: 'Get all degree levels' })
  @Get('degree-levels')
  findAllDegreeLevel() {
    return this.enumsService.findAllDegreeLevel();
  }

  @ApiOperation({ summary: 'Get all months' })
  @Get('months')
  findAllMonths() {
    return this.enumsService.findAllMonths();
  }
}
