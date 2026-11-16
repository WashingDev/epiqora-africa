import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { County } from './entities/county.entity';
import { SubCounty } from './entities/sub-county.entity';

export interface CountyWithSubCounties extends County {
  subCounties: SubCounty[];
}

@Injectable()
export class GeographyService {
  constructor(
    @InjectRepository(County)
    private readonly countyRepository: Repository<County>,
    @InjectRepository(SubCounty)
    private readonly subCountyRepository: Repository<SubCounty>,
  ) {}

  async findAllCounties(): Promise<County[]> {
    return this.countyRepository.find({
      order: {
        code: 'ASC',
      },
    });
  }

  async findCountyById(id: string): Promise<CountyWithSubCounties> {
    const county = await this.countyRepository.findOne({
      where: { id },
    });

    if (!county) {
      throw new NotFoundException(`County with ID '${id}' was not found.`);
    }

    const subCounties = await this.subCountyRepository.find({
      where: { countyId: id },
      order: {
        name: 'ASC',
      },
    });

    return {
      ...county,
      subCounties,
    };
  }

  async findCountyByCode(code: string): Promise<CountyWithSubCounties> {
    const county = await this.countyRepository.findOne({
      where: { code },
    });

    if (!county) {
      throw new NotFoundException(`County with code '${code}' was not found.`);
    }

    const subCounties = await this.subCountyRepository.find({
      where: { countyId: county.id },
      order: {
        name: 'ASC',
      },
    });

    return {
      ...county,
      subCounties,
    };
  }

  async findSubCountiesByCounty(countyId: string): Promise<SubCounty[]> {
    const countyExists = await this.countyRepository.exists({
      where: { id: countyId },
    });

    if (!countyExists) {
      throw new NotFoundException(`County with ID '${countyId}' was not found.`);
    }

    return this.subCountyRepository.find({
      where: { countyId },
      order: {
        name: 'ASC',
      },
    });
  }
}
