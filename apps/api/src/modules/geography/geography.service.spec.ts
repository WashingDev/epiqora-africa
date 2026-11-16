import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';

import { GeographyService } from './geography.service';
import { County } from './entities/county.entity';
import { SubCounty } from './entities/sub-county.entity';

describe('GeographyService', () => {
  let service: GeographyService;
  type AsyncMock<T> = jest.Mock<(...args: any[]) => Promise<T>>;
  let countyRepository: { find: AsyncMock<County[]>; findOne: AsyncMock<County | null>; exists: AsyncMock<boolean> };
  let subCountyRepository: { find: AsyncMock<SubCounty[]> };

  const mockCounty: Partial<County> = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    code: '047',
    name: 'Nairobi',
    capital: 'Nairobi',
    latitude: -1.2921,
    longitude: 36.8219,
  };

  const mockSubCounty: Partial<SubCounty> = {
    id: '223e4567-e89b-12d3-a456-426614174000',
    countyId: '123e4567-e89b-12d3-a456-426614174000',
    code: '047-WST',
    name: 'Westlands',
  };

  beforeEach(async () => {
    countyRepository = {
      find: jest.fn<(...args: any[]) => Promise<County[]>>(),
      findOne: jest.fn<(...args: any[]) => Promise<County | null>>(),
      exists: jest.fn<(...args: any[]) => Promise<boolean>>(),
    };

    subCountyRepository = {
      find: jest.fn<(...args: any[]) => Promise<SubCounty[]>>(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GeographyService,
        {
          provide: getRepositoryToken(County),
          useValue: countyRepository,
        },
        {
          provide: getRepositoryToken(SubCounty),
          useValue: subCountyRepository,
        },
      ],
    }).compile();

    service = module.get<GeographyService>(GeographyService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAllCounties', () => {
    it('should return all counties sorted by code ascending', async () => {
      countyRepository.find!.mockResolvedValue([mockCounty as County]);

      const result = await service.findAllCounties();

      expect(result).toEqual([mockCounty]);
      expect(countyRepository.find).toHaveBeenCalledWith({
        order: { code: 'ASC' },
      });
    });
  });

  describe('findCountyById', () => {
    it('should return a county with its sub-counties', async () => {
      countyRepository.findOne!.mockResolvedValue(mockCounty as County);
      subCountyRepository.find!.mockResolvedValue([mockSubCounty as SubCounty]);

      const result = await service.findCountyById(mockCounty.id as string);

      expect(result).toEqual({ ...mockCounty, subCounties: [mockSubCounty] });
      expect(countyRepository.findOne).toHaveBeenCalledWith({
        where: { id: mockCounty.id },
      });
      expect(subCountyRepository.find).toHaveBeenCalledWith({
        where: { countyId: mockCounty.id },
        order: { name: 'ASC' },
      });
    });

    it('should throw NotFoundException if county does not exist', async () => {
      countyRepository.findOne!.mockResolvedValue(null);

      await expect(
        service.findCountyById('non-existent-id'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findSubCountiesByCounty', () => {
    it('should return sub-counties for a valid county', async () => {
      countyRepository.exists!.mockResolvedValue(true);
      subCountyRepository.find!.mockResolvedValue([mockSubCounty as SubCounty]);

      const result = await service.findSubCountiesByCounty(mockCounty.id as string);

      expect(result).toEqual([mockSubCounty]);
      expect(subCountyRepository.find).toHaveBeenCalledWith({
        where: { countyId: mockCounty.id },
        order: { name: 'ASC' },
      });
    });

    it('should throw NotFoundException if county does not exist', async () => {
      countyRepository.exists!.mockResolvedValue(false);

      await expect(
        service.findSubCountiesByCounty('non-existent-county-id'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});


