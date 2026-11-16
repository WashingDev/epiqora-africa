import {
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';

import { SurveillanceReportStatus } from '../enums/surveillance-report-status.enum';

export class ReviewSurveillanceReportDto {
  @IsEnum(SurveillanceReportStatus)
  @IsIn([SurveillanceReportStatus.VERIFIED, SurveillanceReportStatus.REJECTED])
  @IsNotEmpty()
  status: SurveillanceReportStatus.VERIFIED | SurveillanceReportStatus.REJECTED;

  @ValidateIf((o) => o.status === SurveillanceReportStatus.REJECTED)
  @IsString()
  @IsNotEmpty()
  rejectionReason?: string;

  @IsString()
  @IsOptional()
  notes?: string;
}
