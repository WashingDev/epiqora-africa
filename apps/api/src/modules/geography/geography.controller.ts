import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';

import { NativeSessionGuard } from '../auth/guards/native-session/native-session.guard';
import { GeographyService } from './geography.service';

@Controller('geography')
@UseGuards(NativeSessionGuard)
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
