import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';

import { GeographyController } from './geography.controller';
import { GeographyService, CountyWithSubCounties } from './geography.service';
import { County } from './entities/county.entity';
import { SubCounty } from './entities/sub-county.entity';

describe('GeographyController', () => {
  let controller: GeographyController;
  let service: jest.Mocked<Partial<GeographyService>>;

  const mockCounty: Partial<County> = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    code: '047',
    name: 'Nairobi',
  };

  const mockSubCounty: Partial<SubCounty> = {
    id: '223e4567-e89b-12d3-a456-426614174000',
    name: 'Westlands',
  };

  beforeEach(async () => {
    service = {
      findAllCounties: jest.fn<() => Promise<County[]>>().mockResolvedValue([mockCounty as County]),
      findCountyById: jest.fn<() => Promise<CountyWithSubCounties>>().mockResolvedValue({ ...mockCounty, subCounties: [mockSubCounty as SubCounty] } as CountyWithSubCounties),
      findSubCountiesByCounty: jest.fn<() => Promise<SubCounty[]>>().mockResolvedValue([mockSubCounty as SubCounty]),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [GeographyController],
      providers: [
        {
          provide: GeographyService,
          useValue: service,
        },
      ],
    }).compile();

    controller = module.get<GeographyController>(GeographyController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('findAllCounties should delegate to service', async () => {
    const result = await controller.findAllCounties();
    expect(result).toEqual([mockCounty]);
    expect(service.findAllCounties).toHaveBeenCalled();
  });

  it('findCountyById should delegate to service', async () => {
    const result = await controller.findCountyById(mockCounty.id as string);
    expect(result).toEqual({ ...mockCounty, subCounties: [mockSubCounty] });
    expect(service.findCountyById).toHaveBeenCalledWith(mockCounty.id);
  });

  it('findSubCounties should delegate to service', async () => {
    const result = await controller.findSubCounties(mockCounty.id as string);
    expect(result).toEqual([mockSubCounty]);
    expect(service.findSubCountiesByCounty).toHaveBeenCalledWith(mockCounty.id);
  });
});
