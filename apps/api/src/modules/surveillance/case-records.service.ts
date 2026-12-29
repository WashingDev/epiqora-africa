import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { CaseRecord } from './entities/case-record.entity';
import { Disease } from '../diseases/entities/disease.entity';
import { County } from '../geography/entities/county.entity';
import { SubCounty } from '../geography/entities/sub-county.entity';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateCaseRecordDto } from './dto/create-case-record.dto';
import { UpdateCaseRecordDto } from './dto/update-case-record.dto';
import { QueryCaseRecordsDto } from './dto/query-case-records.dto';
import { ReviewCaseRecordDto } from './dto/review-case-record.dto';
import { CaseReviewStatus } from './enums/case-review-status.enum';

export interface CaseRecordActorContext {
  userId: string;
  membershipId?: string;
}

@Injectable()
export class CaseRecordsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly auditLogsService: AuditLogsService,
    @InjectRepository(CaseRecord)
    private readonly caseRecordRepository: Repository<CaseRecord>,
    @InjectRepository(Disease)
    private readonly diseaseRepository: Repository<Disease>,
    @InjectRepository(County)
    private readonly countyRepository: Repository<County>,
    @InjectRepository(SubCounty)
    private readonly subCountyRepository: Repository<SubCounty>,
  ) {}

  async createCaseRecord(
    organizationId: string,
    dto: CreateCaseRecordDto,
    actor: CaseRecordActorContext,
  ): Promise<CaseRecord> {
    // 1. Validate temporal sequence
    const onset = new Date(dto.symptomOnsetDate);
    const reporting = new Date(dto.reportingDate);
    if (onset > reporting) {
      throw new BadRequestException(
        'Symptom onset date cannot be after the reporting date.',
      );
    }

    if (dto.facilityPresentationDate) {
      const presentation = new Date(dto.facilityPresentationDate);
      if (onset > presentation) {
        throw new BadRequestException(
          'Symptom onset date cannot be after the facility presentation date.',
        );
      }
    }

    // 2. Validate disease reference
    const disease = await this.diseaseRepository.findOne({
      where: { id: dto.diseaseId, isActive: true },
    });
    if (!disease) {
      throw new NotFoundException(`Active disease with ID '${dto.diseaseId}' was not found.`);
    }

    // 3. Validate county reference
    const county = await this.countyRepository.findOne({
      where: { id: dto.countyId },
    });
    if (!county) {
      throw new NotFoundException(`County with ID '${dto.countyId}' was not found.`);
    }

    // 4. Validate sub-county if provided
    if (dto.subCountyId) {
      const subCounty = await this.subCountyRepository.findOne({
        where: { id: dto.subCountyId, countyId: dto.countyId },
      });
      if (!subCounty) {
        throw new BadRequestException(
          `Sub-county with ID '${dto.subCountyId}' does not belong to county '${county.name}'.`,
        );
      }
    }

    // 5. Check duplicate tracking ID within the organization
    const existing = await this.caseRecordRepository.findOne({
      where: {
        organizationId,
        caseTrackingId: dto.caseTrackingId,
      },
    });
    if (existing) {
      throw new ConflictException(
        `Case tracking ID '${dto.caseTrackingId}' already exists in this organization.`,
      );
    }

    // 6. Transactional creation and audit log recording
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(CaseRecord);

      const caseRecord = repository.create({
        ...dto,
        organizationId,
        createdByUserId: actor.userId,
        createdByMembershipId: actor.membershipId ?? null,
        reviewStatus: CaseReviewStatus.PENDING,
        reviewedByUserId: null,
        reviewedByMembershipId: null,
        reviewedAt: null,
        reviewNotes: null,
        rejectionReason: null,
      });

      const saved = await repository.save(caseRecord);

      await this.auditLogsService.record(
        {
          organizationId,
          actorUserId: actor.userId,
          action: 'CASE_RECORD_CREATED',
          targetType: 'CASE_RECORD',
          targetId: saved.id,
          metadata: {
            caseTrackingId: saved.caseTrackingId,
            diseaseCode: disease.code,
            countyCode: county.code,
            classification: saved.classification,
            ingestionSource: saved.ingestionSource,
          },
        },
        manager,
      );

      return saved;
    });
  }

  async findCaseRecords(organizationId: string, query: QueryCaseRecordsDto) {
    const page = query.page && query.page >= 1 ? query.page : 1;
    const limit = query.limit && query.limit >= 1 ? Math.min(100, query.limit) : 20;

    const qb = this.caseRecordRepository
      .createQueryBuilder('case')
      .leftJoinAndSelect('case.disease', 'disease')
      .leftJoinAndSelect('case.county', 'county')
      .leftJoinAndSelect('case.subCounty', 'subCounty')
      .where('case.organizationId = :organizationId', { organizationId });

    if (query.diseaseId) {
      qb.andWhere('case.diseaseId = :diseaseId', { diseaseId: query.diseaseId });
    }

    if (query.countyId) {
      qb.andWhere('case.countyId = :countyId', { countyId: query.countyId });
    }

    if (query.subCountyId) {
      qb.andWhere('case.subCountyId = :subCountyId', { subCountyId: query.subCountyId });
    }

    if (query.classification) {
      qb.andWhere('case.classification = :classification', {
        classification: query.classification,
      });
    }

    if (query.outcome) {
      qb.andWhere('case.outcome = :outcome', { outcome: query.outcome });
    }

    if (query.fromReportingDate) {
      qb.andWhere('case.reportingDate >= :fromReportingDate', {
        fromReportingDate: query.fromReportingDate,
      });
    }

    if (query.toReportingDate) {
      qb.andWhere('case.reportingDate <= :toReportingDate', {
        toReportingDate: query.toReportingDate,
      });
    }

    qb.orderBy('case.reportingDate', 'DESC')
      .addOrderBy('case.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findCaseRecordById(
    organizationId: string,
    id: string,
  ): Promise<CaseRecord> {
    const record = await this.caseRecordRepository.findOne({
      where: { id, organizationId },
      relations: {
        disease: true,
        county: true,
        subCounty: true,
      },
    });

    if (!record) {
      throw new NotFoundException(`Case record with ID '${id}' was not found.`);
    }

    return record;
  }

  async updateCaseRecord(
    organizationId: string,
    id: string,
    dto: UpdateCaseRecordDto,
    actor: CaseRecordActorContext,
  ): Promise<CaseRecord> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(CaseRecord);

      const record = await repository.findOne({
        where: { id, organizationId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!record) {
        throw new NotFoundException(`Case record with ID '${id}' was not found.`);
      }

      const updatedFields = Object.keys(dto);

      if (updatedFields.length === 0) {
        return record;
      }

      const previousClassification = record.classification;
      const previousReviewStatus = record.reviewStatus;
      const previousRejectionReason = record.rejectionReason;
      const previousReviewedByUserId = record.reviewedByUserId;
      const previousReviewedAt = record.reviewedAt;

      const isReclassified =
        dto.classification !== undefined &&
        dto.classification !== previousClassification;

      Object.assign(record, dto);

      const requiresNewReview =
        previousReviewStatus === CaseReviewStatus.REJECTED ||
        previousReviewStatus === CaseReviewStatus.VERIFIED;

      if (requiresNewReview) {
        record.reviewStatus = CaseReviewStatus.PENDING;
        record.reviewedByUserId = null;
        record.reviewedByMembershipId = null;
        record.reviewedAt = null;
        record.reviewNotes = null;
        record.rejectionReason = null;
      }

      const updated = await repository.save(record);

      if (requiresNewReview) {
        await this.auditLogsService.record(
          {
            organizationId,
            actorUserId: actor.userId,
            action:
              previousReviewStatus === CaseReviewStatus.REJECTED
                ? 'CASE_RECORD_RESUBMITTED'
                : 'CASE_RECORD_REOPENED_FOR_REVIEW',
            targetType: 'CASE_RECORD',
            targetId: updated.id,
            metadata: {
              caseTrackingId: updated.caseTrackingId,
              previousReviewStatus,
              newReviewStatus: updated.reviewStatus,
              previousRejectionReason,
              previousReviewedByUserId,
              previousReviewedAt,
              updatedFields,
              ...(isReclassified
                ? {
                    previousClassification,
                    newClassification: updated.classification,
                  }
                : {}),
            },
          },
          manager,
        );
      } else if (isReclassified) {
        await this.auditLogsService.record(
          {
            organizationId,
            actorUserId: actor.userId,
            action: 'CASE_STATUS_RECLASSIFIED',
            targetType: 'CASE_RECORD',
            targetId: updated.id,
            metadata: {
              previousClassification,
              newClassification: updated.classification,
              caseTrackingId: updated.caseTrackingId,
              labConfirmed: updated.labConfirmed,
              updatedFields,
            },
          },
          manager,
        );
      } else {
        await this.auditLogsService.record(
          {
            organizationId,
            actorUserId: actor.userId,
            action: 'CASE_RECORD_UPDATED',
            targetType: 'CASE_RECORD',
            targetId: updated.id,
            metadata: {
              caseTrackingId: updated.caseTrackingId,
              updatedFields,
            },
          },
          manager,
        );
      }

      return updated;
    });
  }

  async reviewCaseRecord(
    organizationId: string,
    id: string,
    dto: ReviewCaseRecordDto,
    actor: CaseRecordActorContext,
  ): Promise<CaseRecord> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(CaseRecord);

      const record = await repository.findOne({
        where: { id, organizationId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!record) {
        throw new NotFoundException(`Case record with ID '${id}' was not found.`);
      }

      if (record.reviewStatus !== CaseReviewStatus.PENDING) {
        throw new ConflictException(
          'Only pending case records can be reviewed. Correct and resubmit the case if another review is required.',
        );
      }

      if (
        dto.status === CaseReviewStatus.REJECTED &&
        !dto.rejectionReason?.trim()
      ) {
        throw new BadRequestException(
          'A rejection reason is required when rejecting a case record.',
        );
      }

      record.reviewStatus = dto.status;
      record.reviewedByUserId = actor.userId;
      record.reviewedByMembershipId = actor.membershipId ?? null;
      record.reviewedAt = new Date();
      record.reviewNotes = dto.notes ?? null;
      record.rejectionReason =
        dto.status === CaseReviewStatus.REJECTED
          ? dto.rejectionReason!.trim()
          : null;

      const updated = await repository.save(record);

      await this.auditLogsService.record(
        {
          organizationId,
          actorUserId: actor.userId,
          action:
            dto.status === CaseReviewStatus.VERIFIED
              ? 'CASE_RECORD_VERIFIED'
              : 'CASE_RECORD_REJECTED',
          targetType: 'CASE_RECORD',
          targetId: updated.id,
          metadata: {
            caseTrackingId: updated.caseTrackingId,
            reviewStatus: updated.reviewStatus,
            rejectionReason: updated.rejectionReason,
            reviewNotes: updated.reviewNotes,
            reviewedByMembershipId: updated.reviewedByMembershipId,
            reviewedAt: updated.reviewedAt,
          },
        },
        manager,
      );

      return updated;
    });
  }
}
