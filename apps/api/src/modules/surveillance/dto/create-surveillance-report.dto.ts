import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { PeriodType } from '../enums/period-type.enum';

export class CreateSurveillanceReportDto {
  @IsUUID()
  @IsNotEmpty()
  diseaseId: string;

  @IsUUID()
  @IsNotEmpty()
  countyId: string;

  @IsUUID()
  @IsOptional()
  subCountyId?: string;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  facilityName?: string;

  @IsEnum(PeriodType)
  @IsNotEmpty()
  periodType: PeriodType;

  @IsInt()
  @Min(2000)
  @Max(2100)
  @IsNotEmpty()
  periodYear: number;

  @IsInt()
  @Min(1)
  @Max(53)
  @IsNotEmpty()
  periodUnit: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  suspectedCases?: number = 0;

  @IsInt()
  @Min(0)
  @IsOptional()
  confirmedCases?: number = 0;

  @IsInt()
  @Min(0)
  @IsOptional()
  deaths?: number = 0;

  @IsInt()
  @Min(0)
  @IsOptional()
  hospitalizedCases?: number = 0;
}
