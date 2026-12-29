import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

import { Organization } from '../../organizations/entities/organization.entity';
import { OrganizationMembership } from '../../organization-memberships/entities/organization-membership.entity';
import { Disease } from '../../diseases/entities/disease.entity';
import { County } from '../../geography/entities/county.entity';
import { SubCounty } from '../../geography/entities/sub-county.entity';
import { CaseClassification } from '../enums/case-classification.enum';
import { CaseOutcome } from '../enums/case-outcome.enum';
import { Sex } from '../enums/sex.enum';
import { IngestionSource } from '../enums/ingestion-source.enum';
import { CaseReviewStatus } from '../enums/case-review-status.enum';

@Entity({ name: 'case_records' })
@Unique('UQ_case_records_org_tracking_id', ['organizationId', 'caseTrackingId'])
@Check('CHK_case_onset_before_reporting', '"symptom_onset_date" <= "reporting_date"')
@Index('IDX_case_records_org_reporting_date', ['organizationId', 'reportingDate'])
@Index('IDX_case_records_org_disease', ['organizationId', 'diseaseId'])
@Index('IDX_case_records_org_county', ['organizationId', 'countyId'])
@Index('IDX_case_records_classification', ['classification'])
@Index('IDX_case_records_reviewed_by_membership', ['reviewedByMembershipId', 'organizationId'])
export class CaseRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @ManyToOne(() => Organization, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'organization_id' })
  organization: Organization;

  @Column({ name: 'disease_id', type: 'uuid' })
  diseaseId: string;

  @ManyToOne(() => Disease, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'disease_id' })
  disease: Disease;

  @Column({ name: 'county_id', type: 'uuid' })
  countyId: string;

  @ManyToOne(() => County, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'county_id' })
  county: County;

  @Column({ name: 'sub_county_id', type: 'uuid', nullable: true })
  subCountyId: string | null;

  @ManyToOne(() => SubCounty, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'sub_county_id' })
  subCounty: SubCounty | null;

  @Column({
    name: 'case_tracking_id',
    type: 'varchar',
    length: 64,
  })
  caseTrackingId: string;

  @Column({
    name: 'facility_name',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  facilityName: string | null;

  @Column({
    name: 'age_years',
    type: 'integer',
    nullable: true,
  })
  ageYears: number | null;

  @Column({
    name: 'age_months',
    type: 'integer',
    nullable: true,
  })
  ageMonths: number | null;

  @Column({
    type: 'enum',
    enum: Sex,
    enumName: 'sex_enum',
    default: Sex.UNKNOWN,
  })
  sex: Sex;

  @Column({
    name: 'is_pregnant',
    type: 'boolean',
    nullable: true,
  })
  isPregnant: boolean | null;

  @Column({
    name: 'symptom_onset_date',
    type: 'date',
  })
  symptomOnsetDate: string;

  @Column({
    name: 'facility_presentation_date',
    type: 'date',
    nullable: true,
  })
  facilityPresentationDate: string | null;

  @Column({
    name: 'reporting_date',
    type: 'date',
  })
  reportingDate: string;

  @Column({
    type: 'enum',
    enum: CaseClassification,
    enumName: 'case_classification_enum',
    default: CaseClassification.SUSPECTED,
  })
  classification: CaseClassification;

  @Column({
    type: 'enum',
    enum: CaseOutcome,
    enumName: 'case_outcome_enum',
    default: CaseOutcome.UNKNOWN,
  })
  outcome: CaseOutcome;

  @Column({
    name: 'specimen_collected',
    type: 'boolean',
    default: false,
  })
  specimenCollected: boolean;

  @Column({
    name: 'specimen_collection_date',
    type: 'date',
    nullable: true,
  })
  specimenCollectionDate: string | null;

  @Column({
    name: 'lab_test_type',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  labTestType: string | null;

  @Column({
    name: 'lab_result_date',
    type: 'date',
    nullable: true,
  })
  labResultDate: string | null;

  @Column({
    name: 'lab_confirmed',
    type: 'boolean',
    default: false,
  })
  labConfirmed: boolean;

  @Column({
    name: 'ingestion_source',
    type: 'varchar',
    length: 50,
    default: IngestionSource.PORTAL_WEB,
  })
  ingestionSource: string;

  @Column({
    name: 'created_by_user_id',
    type: 'varchar',
    length: 255,
  })
  createdByUserId: string;

  @Column({
    name: 'created_by_membership_id',
    type: 'uuid',
    nullable: true,
  })
  createdByMembershipId: string | null;

  @ManyToOne(() => OrganizationMembership, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'created_by_membership_id' })
  createdByMembership: OrganizationMembership | null;

  @Column({
    name: 'review_status',
    type: 'enum',
    enum: CaseReviewStatus,
    enumName: 'case_review_status_enum',
    default: CaseReviewStatus.PENDING,
  })
  reviewStatus: CaseReviewStatus;

  @Column({
    name: 'reviewed_by_user_id',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  reviewedByUserId: string | null;

  @Column({
    name: 'reviewed_by_membership_id',
    type: 'uuid',
    nullable: true,
  })
  reviewedByMembershipId: string | null;

  @ManyToOne(() => OrganizationMembership, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn([
    {
      name: 'reviewed_by_membership_id',
      referencedColumnName: 'id',
    },
    {
      name: 'organization_id',
      referencedColumnName: 'organizationId',
    },
  ])
  reviewedByMembership: OrganizationMembership | null;

  @Column({
    name: 'reviewed_at',
    type: 'timestamptz',
    nullable: true,
  })
  reviewedAt: Date | null;

  @Column({
    name: 'review_notes',
    type: 'text',
    nullable: true,
  })
  reviewNotes: string | null;

  @Column({
    name: 'rejection_reason',
    type: 'text',
    nullable: true,
  })
  rejectionReason: string | null;
  @Column({
    type: 'text',
    nullable: true,
  })
  notes: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
