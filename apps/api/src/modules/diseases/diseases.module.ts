import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from '../auth/auth.module';
import { Disease } from './entities/disease.entity';
import { DiseaseClassification } from './entities/disease-classification.entity';
import { DiseasesService } from './diseases.service';
import { DiseasesController } from './diseases.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Disease, DiseaseClassification]), AuthModule],
  controllers: [DiseasesController],
  providers: [DiseasesService],
  exports: [DiseasesService],
})
export class DiseasesModule {}
