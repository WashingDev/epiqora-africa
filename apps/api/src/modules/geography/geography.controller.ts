import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { GeographyService } from './geography.service';

@Controller('geography')
@UseGuards(JwtAuthGuard)
export class GeographyController {
  constructor(private readonly geographyService: GeographyService) {}

  @Get('counties')
  findAllCounties() {
    return this.geographyService.findAllCounties();
  }

  @Get('counties/:id')
  findCountyById(@Param('id', ParseUUIDPipe) id: string) {
    return this.geographyService.findCountyById(id);
  }

  @Get('counties/:countyId/sub-counties')
  findSubCounties(@Param('countyId', ParseUUIDPipe) countyId: string) {
    return this.geographyService.findSubCountiesByCounty(countyId);
  }
}
