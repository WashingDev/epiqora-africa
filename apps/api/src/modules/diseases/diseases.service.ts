import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Disease } from './entities/disease.entity';
import { DiseaseClassification } from './entities/disease-classification.entity';

export interface ClassificationWithDiseases extends DiseaseClassification {
  diseases: Disease[];
}

@Injectable()
export class DiseasesService {
  constructor(
    @InjectRepository(Disease)
    private readonly diseaseRepository: Repository<Disease>,
    @InjectRepository(DiseaseClassification)
    private readonly classificationRepository: Repository<DiseaseClassification>,
  ) {}

  async findAllDiseases(): Promise<Disease[]> {
    return this.diseaseRepository.find({
      where: { isActive: true },
      relations: {
        classification: true,
      },
      order: {
        name: 'ASC',
      },
    });
  }

  async findDiseaseById(id: string): Promise<Disease> {
    const disease = await this.diseaseRepository.findOne({
      where: { id, isActive: true },
      relations: {
        classification: true,
      },
    });

    if (!disease) {
      throw new NotFoundException(`Disease with ID '${id}' was not found.`);
    }

    return disease;
  }

  async findDiseaseByCode(code: string): Promise<Disease> {
    const disease = await this.diseaseRepository.findOne({
      where: { code, isActive: true },
      relations: {
        classification: true,
      },
    });

    if (!disease) {
      throw new NotFoundException(`Disease with code '${code}' was not found.`);
    }

    return disease;
  }

  async findAllClassifications(): Promise<DiseaseClassification[]> {
    return this.classificationRepository.find({
      where: { isActive: true },
      order: {
        name: 'ASC',
      },
    });
  }

  async findClassificationById(
    id: string,
  ): Promise<ClassificationWithDiseases> {
    const classification = await this.classificationRepository.findOne({
      where: { id, isActive: true },
    });

    if (!classification) {
      throw new NotFoundException(
        `Disease classification with ID '${id}' was not found.`,
      );
    }

    const diseases = await this.diseaseRepository.find({
      where: { classificationId: id, isActive: true },
      order: {
        name: 'ASC',
      },
    });

    return {
      ...classification,
      diseases,
    };
  }
}
