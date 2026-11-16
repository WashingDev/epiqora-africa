import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

import { CaseClassification } from '../enums/case-classification.enum';
import { CaseOutcome } from '../enums/case-outcome.enum';

export class QueryCaseRecordsDto {
  @IsUUID()
  @IsOptional()
  diseaseId?: string;

  @IsUUID()
  @IsOptional()
  countyId?: string;

  @IsUUID()
  @IsOptional()
  subCountyId?: string;

  @IsEnum(CaseClassification)
  @IsOptional()
  classification?: CaseClassification;

  @IsEnum(CaseOutcome)
  @IsOptional()
  outcome?: CaseOutcome;

  @IsISO8601()
  @IsOptional()
  fromReportingDate?: string;

  @IsISO8601()
  @IsOptional()
  toReportingDate?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limit?: number = 20;
}
