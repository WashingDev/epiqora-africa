import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { CaseClassification } from '../enums/case-classification.enum';
import { CaseOutcome } from '../enums/case-outcome.enum';
import { Sex } from '../enums/sex.enum';
import { IngestionSource } from '../enums/ingestion-source.enum';

export class CreateCaseRecordDto {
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
  @IsNotEmpty()
  @MaxLength(64)
  caseTrackingId: string;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  facilityName?: string;

  @IsInt()
  @Min(0)
  @Max(130)
  @IsOptional()
  ageYears?: number;

  @IsInt()
  @Min(0)
  @Max(11)
  @IsOptional()
  ageMonths?: number;

  @IsEnum(Sex)
  @IsOptional()
  sex?: Sex;

  @IsBoolean()
  @IsOptional()
  isPregnant?: boolean;

  @IsISO8601()
  @IsNotEmpty()
  symptomOnsetDate: string;

  @IsISO8601()
  @IsOptional()
  facilityPresentationDate?: string;

  @IsISO8601()
  @IsNotEmpty()
  reportingDate: string;

  @IsEnum(CaseClassification)
  @IsOptional()
  classification?: CaseClassification;

  @IsEnum(CaseOutcome)
  @IsOptional()
  outcome?: CaseOutcome;

  @IsBoolean()
  @IsOptional()
  specimenCollected?: boolean;

  @IsISO8601()
  @IsOptional()
  specimenCollectionDate?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  labTestType?: string;

  @IsISO8601()
  @IsOptional()
  labResultDate?: string;

  @IsBoolean()
  @IsOptional()
  labConfirmed?: boolean;

  @IsEnum(IngestionSource)
  @IsOptional()
  ingestionSource?: IngestionSource;

  @IsString()
  @IsOptional()
  notes?: string;
}
