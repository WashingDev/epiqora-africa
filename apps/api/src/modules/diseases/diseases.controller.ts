import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';

import { NativeSessionGuard } from '../auth/guards/native-session/native-session.guard';
import { DiseasesService } from './diseases.service';

@Controller('diseases')
@UseGuards(NativeSessionGuard)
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
