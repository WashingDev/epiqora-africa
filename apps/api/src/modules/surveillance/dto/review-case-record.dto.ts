import {
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

import { CaseReviewStatus } from '../enums/case-review-status.enum';

export class ReviewCaseRecordDto {
  @IsEnum(CaseReviewStatus)
  @IsIn([CaseReviewStatus.VERIFIED, CaseReviewStatus.REJECTED])
  @IsNotEmpty()
  status: CaseReviewStatus.VERIFIED | CaseReviewStatus.REJECTED;

  @ValidateIf((o) => o.status === CaseReviewStatus.REJECTED)
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  rejectionReason?: string;

  @IsString()
  @IsOptional()
  @MaxLength(2000)
  notes?: string;
}
