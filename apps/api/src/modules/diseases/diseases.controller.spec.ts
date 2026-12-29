import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { GUARDS_METADATA } from '@nestjs/common/constants';

import { NativeSessionGuard } from '../auth/guards/native-session/native-session.guard';
import { DiseasesController } from './diseases.controller';
import { DiseasesService, ClassificationWithDiseases } from './diseases.service';
import { Disease } from './entities/disease.entity';
import { DiseaseClassification } from './entities/disease-classification.entity';

describe('DiseasesController', () => {
  let controller: DiseasesController;
  let service: jest.Mocked<Partial<DiseasesService>>;

  const mockDisease: Partial<Disease> = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    code: 'CHOLERA',
    name: 'Cholera',
  };

  const mockClassification: Partial<DiseaseClassification> = {
    id: '223e4567-e89b-12d3-a456-426614174000',
    code: 'ENTERIC_WATERBORNE',
    name: 'Enteric and Waterborne Diseases',
  };

  beforeEach(() => {
    service = {
      findAllDiseases: jest
        .fn<() => Promise<Disease[]>>()
        .mockResolvedValue([mockDisease as Disease]),
      findDiseaseById: jest
        .fn<() => Promise<Disease>>()
        .mockResolvedValue(mockDisease as Disease),
      findAllClassifications: jest
        .fn<() => Promise<DiseaseClassification[]>>()
        .mockResolvedValue([mockClassification as DiseaseClassification]),
      findClassificationById: jest
        .fn<() => Promise<ClassificationWithDiseases>>()
        .mockResolvedValue({
          ...mockClassification,
          diseases: [mockDisease as Disease],
        } as ClassificationWithDiseases),
    };

    controller = new DiseasesController(service as unknown as DiseasesService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should apply NativeSessionGuard to the controller', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, DiseasesController);
    expect(guards).toContain(NativeSessionGuard);
  });

  it('findAllDiseases should delegate to service', async () => {
    const result = await controller.findAllDiseases();
    expect(result).toEqual([mockDisease]);
    expect(service.findAllDiseases).toHaveBeenCalled();
  });

  it('findDiseaseById should delegate to service', async () => {
    const result = await controller.findDiseaseById(mockDisease.id as string);
    expect(result).toEqual(mockDisease);
    expect(service.findDiseaseById).toHaveBeenCalledWith(mockDisease.id);
  });

  it('findAllClassifications should delegate to service', async () => {
    const result = await controller.findAllClassifications();
    expect(result).toEqual([mockClassification]);
    expect(service.findAllClassifications).toHaveBeenCalled();
  });

  it('findClassificationById should delegate to service', async () => {
    const result = await controller.findClassificationById(
      mockClassification.id as string,
    );
    expect(result).toEqual({
      ...mockClassification,
      diseases: [mockDisease],
    });
    expect(service.findClassificationById).toHaveBeenCalledWith(
      mockClassification.id,
    );
  });
});
