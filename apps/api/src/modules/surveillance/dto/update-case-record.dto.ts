import {
  IsBoolean,
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import { CaseClassification } from '../enums/case-classification.enum';
import { CaseOutcome } from '../enums/case-outcome.enum';

export class UpdateCaseRecordDto {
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

  @IsString()
  @IsOptional()
  notes?: string;
}
