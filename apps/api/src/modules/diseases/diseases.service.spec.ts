import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';

import { DiseasesService } from './diseases.service';
import { Disease } from './entities/disease.entity';
import { DiseaseClassification } from './entities/disease-classification.entity';

describe('DiseasesService', () => {
  let service: DiseasesService;
  type AsyncMock<T> = jest.Mock<(...args: any[]) => Promise<T>>;
  let diseaseRepository: { find: AsyncMock<Disease[]>; findOne: AsyncMock<Disease | null> };
  let classificationRepository: { find: AsyncMock<DiseaseClassification[]>; findOne: AsyncMock<DiseaseClassification | null> };

  const mockClassification: Partial<DiseaseClassification> = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    code: 'ENTERIC_WATERBORNE',
    name: 'Enteric and Waterborne Diseases',
    isActive: true,
  };

  const mockDisease: Partial<Disease> = {
    id: '223e4567-e89b-12d3-a456-426614174000',
    classificationId: '123e4567-e89b-12d3-a456-426614174000',
    code: 'CHOLERA',
    name: 'Cholera',
    icd10Code: 'A00',
    whoPriority: true,
    mandatoryReporting: true,
    isActive: true,
  };

  beforeEach(async () => {
    diseaseRepository = {
      find: jest.fn<(...args: any[]) => Promise<Disease[]>>(),
      findOne: jest.fn<(...args: any[]) => Promise<Disease | null>>(),
    };

    classificationRepository = {
      find: jest.fn<(...args: any[]) => Promise<DiseaseClassification[]>>(),
      findOne: jest.fn<(...args: any[]) => Promise<DiseaseClassification | null>>(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DiseasesService,
        {
          provide: getRepositoryToken(Disease),
          useValue: diseaseRepository,
        },
        {
          provide: getRepositoryToken(DiseaseClassification),
          useValue: classificationRepository,
        },
      ],
    }).compile();

    service = module.get<DiseasesService>(DiseasesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAllDiseases', () => {
    it('should return active diseases with their classification', async () => {
      diseaseRepository.find!.mockResolvedValue([mockDisease as Disease]);

      const result = await service.findAllDiseases();

      expect(result).toEqual([mockDisease]);
      expect(diseaseRepository.find).toHaveBeenCalledWith({
        where: { isActive: true },
        relations: { classification: true },
        order: { name: 'ASC' },
      });
    });
  });

  describe('findDiseaseById', () => {
    it('should return disease if found', async () => {
      diseaseRepository.findOne!.mockResolvedValue(mockDisease as Disease);

      const result = await service.findDiseaseById(mockDisease.id as string);

      expect(result).toEqual(mockDisease);
      expect(diseaseRepository.findOne).toHaveBeenCalledWith({
        where: { id: mockDisease.id, isActive: true },
        relations: { classification: true },
      });
    });

    it('should throw NotFoundException if disease not found', async () => {
      diseaseRepository.findOne!.mockResolvedValue(null);

      await expect(
        service.findDiseaseById('non-existent-id'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAllClassifications', () => {
    it('should return all active classifications', async () => {
      classificationRepository.find!.mockResolvedValue([
        mockClassification as DiseaseClassification,
      ]);

      const result = await service.findAllClassifications();

      expect(result).toEqual([mockClassification]);
      expect(classificationRepository.find).toHaveBeenCalledWith({
        where: { isActive: true },
        order: { name: 'ASC' },
      });
    });
  });

  describe('findClassificationById', () => {
    it('should return classification with diseases', async () => {
      classificationRepository.findOne!.mockResolvedValue(
        mockClassification as DiseaseClassification,
      );
      diseaseRepository.find!.mockResolvedValue([
        mockDisease as Disease,
      ]);

      const result = await service.findClassificationById(
        mockClassification.id as string,
      );

      expect(result).toEqual({ ...mockClassification, diseases: [mockDisease] });
      expect(classificationRepository.findOne).toHaveBeenCalledWith({
        where: { id: mockClassification.id, isActive: true },
      });
      expect(diseaseRepository.find).toHaveBeenCalledWith({
        where: { classificationId: mockClassification.id, isActive: true },
        order: { name: 'ASC' },
      });
    });

    it('should throw NotFoundException if classification not found', async () => {
      classificationRepository.findOne!.mockResolvedValue(null);

      await expect(
        service.findClassificationById('non-existent-id'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});


