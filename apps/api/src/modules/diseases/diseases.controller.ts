import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { DiseasesService } from './diseases.service';

@Controller('diseases')
@UseGuards(JwtAuthGuard)
export class DiseasesController {
  constructor(private readonly diseasesService: DiseasesService) {}

  @Get('classifications')
  findAllClassifications() {
    return this.diseasesService.findAllClassifications();
  }

  @Get('classifications/:id')
  findClassificationById(@Param('id', ParseUUIDPipe) id: string) {
    return this.diseasesService.findClassificationById(id);
  }

  @Get()
  findAllDiseases() {
    return this.diseasesService.findAllDiseases();
  }

  @Get(':id')
  findDiseaseById(@Param('id', ParseUUIDPipe) id: string) {
    return this.diseasesService.findDiseaseById(id);
  }
}
