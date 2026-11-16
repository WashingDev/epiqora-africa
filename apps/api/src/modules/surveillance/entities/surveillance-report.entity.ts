import {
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
import { PeriodType } from '../enums/period-type.enum';
import { SurveillanceReportStatus } from '../enums/surveillance-report-status.enum';

@Entity({ name: 'surveillance_reports' })
@Unique('UQ_surveillance_reports_period', [
  'organizationId',
  'diseaseId',
  'countyId',
  'periodType',
  'periodYear',
  'periodUnit',
])
@Index('IDX_surveillance_reports_org_status', ['organizationId', 'status'])
export class SurveillanceReport {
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
    name: 'facility_name',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  facilityName: string | null;

  @Column({
    name: 'period_type',
    type: 'enum',
    enum: PeriodType,
    enumName: 'report_period_type_enum',
    default: PeriodType.WEEKLY,
  })
  periodType: PeriodType;

  @Column({
    name: 'period_year',
    type: 'integer',
  })
  periodYear: number;

  @Column({
    name: 'period_unit',
    type: 'integer',
  })
  periodUnit: number;

  @Column({
    name: 'suspected_cases',
    type: 'integer',
    default: 0,
  })
  suspectedCases: number;

  @Column({
    name: 'confirmed_cases',
    type: 'integer',
    default: 0,
  })
  confirmedCases: number;

  @Column({
    name: 'deaths',
    type: 'integer',
    default: 0,
  })
  deaths: number;

  @Column({
    name: 'hospitalized_cases',
    type: 'integer',
    default: 0,
  })
  hospitalizedCases: number;

  @Column({
    type: 'enum',
    enum: SurveillanceReportStatus,
    enumName: 'surveillance_report_status_enum',
    default: SurveillanceReportStatus.DRAFT,
  })
  status: SurveillanceReportStatus;

  @Column({
    name: 'submitted_by_user_id',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  submittedByUserId: string | null;

  @Column({
    name: 'submitted_by_membership_id',
    type: 'uuid',
    nullable: true,
  })
  submittedByMembershipId: string | null;

  @ManyToOne(() => OrganizationMembership, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'submitted_by_membership_id' })
  submittedByMembership: OrganizationMembership | null;

  @Column({
    name: 'reviewed_by_user_id',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  reviewedByUserId: string | null;

  @Column({
    name: 'reviewed_at',
    type: 'timestamptz',
    nullable: true,
  })
  reviewedAt: Date | null;

  @Column({
    name: 'rejection_reason',
    type: 'text',
    nullable: true,
  })
  rejectionReason: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
