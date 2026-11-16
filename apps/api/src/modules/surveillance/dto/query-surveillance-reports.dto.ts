import {
  IsEnum,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

import { PeriodType } from '../enums/period-type.enum';
import { SurveillanceReportStatus } from '../enums/surveillance-report-status.enum';

export class QuerySurveillanceReportsDto {
  @IsUUID()
  @IsOptional()
  diseaseId?: string;

  @IsUUID()
  @IsOptional()
  countyId?: string;

  @IsEnum(PeriodType)
  @IsOptional()
  periodType?: PeriodType;

  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @IsOptional()
  periodYear?: number;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  periodUnit?: number;

  @IsEnum(SurveillanceReportStatus)
  @IsOptional()
  status?: SurveillanceReportStatus;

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
