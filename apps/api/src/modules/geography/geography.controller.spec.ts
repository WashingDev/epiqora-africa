import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { GUARDS_METADATA } from '@nestjs/common/constants';

import { NativeSessionGuard } from '../auth/guards/native-session/native-session.guard';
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

  beforeEach(() => {
    service = {
      findAllCounties: jest
        .fn<() => Promise<County[]>>()
        .mockResolvedValue([mockCounty as County]),
      findCountyById: jest
        .fn<() => Promise<CountyWithSubCounties>>()
        .mockResolvedValue({
          ...mockCounty,
          subCounties: [mockSubCounty as SubCounty],
        } as CountyWithSubCounties),
      findSubCountiesByCounty: jest
        .fn<() => Promise<SubCounty[]>>()
        .mockResolvedValue([mockSubCounty as SubCounty]),
    };

    controller = new GeographyController(
      service as unknown as GeographyService,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should apply NativeSessionGuard to the controller', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, GeographyController);
    expect(guards).toContain(NativeSessionGuard);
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
