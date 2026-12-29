import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { SurveillanceReport } from './entities/surveillance-report.entity';
import { Disease } from '../diseases/entities/disease.entity';
import { County } from '../geography/entities/county.entity';
import { SubCounty } from '../geography/entities/sub-county.entity';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { SurveillanceReportStatus } from './enums/surveillance-report-status.enum';
import { CreateSurveillanceReportDto } from './dto/create-surveillance-report.dto';
import { ReviewSurveillanceReportDto } from './dto/review-surveillance-report.dto';
import { QuerySurveillanceReportsDto } from './dto/query-surveillance-reports.dto';

export interface ReportActorContext {
  userId: string;
  membershipId?: string;
}

@Injectable()
export class SurveillanceReportsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly auditLogsService: AuditLogsService,
    @InjectRepository(SurveillanceReport)
    private readonly reportRepository: Repository<SurveillanceReport>,
    @InjectRepository(Disease)
    private readonly diseaseRepository: Repository<Disease>,
    @InjectRepository(County)
    private readonly countyRepository: Repository<County>,
    @InjectRepository(SubCounty)
    private readonly subCountyRepository: Repository<SubCounty>,
  ) {}

  async createReport(
    organizationId: string,
    dto: CreateSurveillanceReportDto,
    actor: ReportActorContext,
  ): Promise<SurveillanceReport> {
    const disease = await this.diseaseRepository.findOne({
      where: { id: dto.diseaseId, isActive: true },
    });
    if (!disease) {
      throw new NotFoundException(`Active disease with ID '${dto.diseaseId}' was not found.`);
    }

    const county = await this.countyRepository.findOne({
      where: { id: dto.countyId },
    });
    if (!county) {
      throw new NotFoundException(`County with ID '${dto.countyId}' was not found.`);
    }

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

    const existing = await this.reportRepository.findOne({
      where: {
        organizationId,
        diseaseId: dto.diseaseId,
        countyId: dto.countyId,
        periodType: dto.periodType,
        periodYear: dto.periodYear,
        periodUnit: dto.periodUnit,
      },
    });

    if (existing) {
      throw new ConflictException(
        'A surveillance report for this disease, county, and period already exists in your organization.',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(SurveillanceReport);

      const report = repository.create({
        ...dto,
        organizationId,
        status: SurveillanceReportStatus.SUBMITTED,
        submittedByUserId: actor.userId,
        submittedByMembershipId: actor.membershipId ?? null,
      });

      const saved = await repository.save(report);

      await this.auditLogsService.record(
        {
          organizationId,
          actorUserId: actor.userId,
          action: 'SURVEILLANCE_REPORT_SUBMITTED',
          targetType: 'SURVEILLANCE_REPORT',
          targetId: saved.id,
          metadata: {
            diseaseCode: disease.code,
            countyCode: county.code,
            periodType: saved.periodType,
            periodYear: saved.periodYear,
            periodUnit: saved.periodUnit,
            suspectedCases: saved.suspectedCases,
            confirmedCases: saved.confirmedCases,
            deaths: saved.deaths,
          },
        },
        manager,
      );

      return saved;
    });
  }

  async findReports(organizationId: string, query: QuerySurveillanceReportsDto) {
    const page = query.page && query.page >= 1 ? query.page : 1;
    const limit = query.limit && query.limit >= 1 ? Math.min(100, query.limit) : 20;

    const qb = this.reportRepository
      .createQueryBuilder('report')
      .leftJoinAndSelect('report.disease', 'disease')
      .leftJoinAndSelect('report.county', 'county')
      .leftJoinAndSelect('report.subCounty', 'subCounty')
      .where('report.organizationId = :organizationId', { organizationId });

    if (query.diseaseId) {
      qb.andWhere('report.diseaseId = :diseaseId', { diseaseId: query.diseaseId });
    }

    if (query.countyId) {
      qb.andWhere('report.countyId = :countyId', { countyId: query.countyId });
    }

    if (query.periodType) {
      qb.andWhere('report.periodType = :periodType', { periodType: query.periodType });
    }

    if (query.periodYear) {
      qb.andWhere('report.periodYear = :periodYear', { periodYear: query.periodYear });
    }

    if (query.periodUnit) {
      qb.andWhere('report.periodUnit = :periodUnit', { periodUnit: query.periodUnit });
    }

    if (query.status) {
      qb.andWhere('report.status = :status', { status: query.status });
    }

    qb.orderBy('report.periodYear', 'DESC')
      .addOrderBy('report.periodUnit', 'DESC')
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

  async findReportById(
    organizationId: string,
    id: string,
  ): Promise<SurveillanceReport> {
    const report = await this.reportRepository.findOne({
      where: { id, organizationId },
      relations: {
        disease: true,
        county: true,
        subCounty: true,
      },
    });

    if (!report) {
      throw new NotFoundException(
        `Surveillance report with ID '${id}' was not found.`,
      );
    }

    return report;
  }

  async reviewReport(
    organizationId: string,
    id: string,
    dto: ReviewSurveillanceReportDto,
    actor: ReportActorContext,
  ): Promise<SurveillanceReport> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(SurveillanceReport);

      const report = await repository.findOne({
        where: { id, organizationId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!report) {
        throw new NotFoundException(
          `Surveillance report with ID '${id}' was not found.`,
        );
      }

      if (report.status === SurveillanceReportStatus.VERIFIED) {
        throw new BadRequestException('Report has already been verified.');
      }

      report.status = dto.status;
      report.reviewedByUserId = actor.userId;
      report.reviewedAt = new Date();
      report.rejectionReason = dto.rejectionReason ?? null;

      const updated = await repository.save(report);

      await this.auditLogsService.record(
        {
          organizationId,
          actorUserId: actor.userId,
          action:
            dto.status === SurveillanceReportStatus.VERIFIED
              ? 'SURVEILLANCE_REPORT_VERIFIED'
              : 'SURVEILLANCE_REPORT_REJECTED',
          targetType: 'SURVEILLANCE_REPORT',
          targetId: updated.id,
          metadata: {
            status: updated.status,
            rejectionReason: updated.rejectionReason,
            notes: dto.notes ?? null,
          },
        },
        manager,
      );

      return updated;
    });
  }
}
