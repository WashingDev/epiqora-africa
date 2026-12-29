import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

import { SurveillanceReportsService } from './surveillance-reports.service';
import { SurveillanceReport } from './entities/surveillance-report.entity';
import { Disease } from '../diseases/entities/disease.entity';
import { County } from '../geography/entities/county.entity';
import { SubCounty } from '../geography/entities/sub-county.entity';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { PeriodType } from './enums/period-type.enum';
import { SurveillanceReportStatus } from './enums/surveillance-report-status.enum';

describe('SurveillanceReportsService', () => {
  let service: SurveillanceReportsService;
  let dataSource: { transaction: jest.Mock<(...args: any[]) => Promise<any>> };
  let auditLogsService: { record: jest.Mock<(...args: any[]) => Promise<any>> };
  let reportRepository: { findOne: jest.Mock<(...args: any[]) => Promise<Partial<SurveillanceReport> | null>>; createQueryBuilder: jest.Mock<(...args: any[]) => any> };
  let diseaseRepository: { findOne: jest.Mock<(...args: any[]) => Promise<Partial<Disease> | null>> };
  let countyRepository: { findOne: jest.Mock<(...args: any[]) => Promise<Partial<County> | null>> };
  let subCountyRepository: { findOne: jest.Mock<(...args: any[]) => Promise<Partial<SubCounty> | null>> };

  const mockOrgId = 'org-1111-2222-3333';
  const mockActor = { userId: 'user-123', membershipId: 'mem-456' };

  const mockDisease: Partial<Disease> = {
    id: 'dis-001',
    code: 'CHOLERA',
    name: 'Cholera',
    isActive: true,
  };

  const mockCounty: Partial<County> = {
    id: 'cnt-047',
    code: '047',
    name: 'Nairobi',
  };

  const mockReport: Partial<SurveillanceReport> = {
    id: 'rep-001',
    organizationId: mockOrgId,
    diseaseId: 'dis-001',
    countyId: 'cnt-047',
    periodType: PeriodType.WEEKLY,
    periodYear: 2026,
    periodUnit: 42,
    suspectedCases: 10,
    confirmedCases: 3,
    deaths: 0,
    hospitalizedCases: 2,
    status: SurveillanceReportStatus.SUBMITTED,
  };

  beforeEach(async () => {
    reportRepository = {
      findOne: jest.fn<(...args: any[]) => Promise<any>>(),
      createQueryBuilder: jest.fn<(...args: any[]) => any>(),
    };

    diseaseRepository = {
      findOne: jest.fn<(...args: any[]) => Promise<any>>(),
    };

    countyRepository = {
      findOne: jest.fn<(...args: any[]) => Promise<any>>(),
    };

    subCountyRepository = {
      findOne: jest.fn<(...args: any[]) => Promise<any>>(),
    };

    auditLogsService = {
      record: jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue({}),
    };

    dataSource = {
      transaction: jest.fn<(...args: any[]) => Promise<any>>().mockImplementation(async (callback: (manager: EntityManager) => Promise<any>) => {
        const mockManager = {
          getRepository: jest.fn().mockReturnValue({
            create: jest.fn<(...args: any[]) => any>().mockImplementation((dto: any) => ({ ...dto, id: 'rep-001' })),
            save: jest.fn().mockImplementation(async (entity) => entity),
            findOne: jest.fn<(...args: any[]) => Promise<any>>(),
          }),
        } as unknown as EntityManager;
        return callback(mockManager);
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SurveillanceReportsService,
        { provide: DataSource, useValue: dataSource },
        { provide: AuditLogsService, useValue: auditLogsService },
        { provide: getRepositoryToken(SurveillanceReport), useValue: reportRepository },
        { provide: getRepositoryToken(Disease), useValue: diseaseRepository },
        { provide: getRepositoryToken(County), useValue: countyRepository },
        { provide: getRepositoryToken(SubCounty), useValue: subCountyRepository },
      ],
    }).compile();

    service = module.get<SurveillanceReportsService>(SurveillanceReportsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createReport', () => {
    const validDto = {
      diseaseId: 'dis-001',
      countyId: 'cnt-047',
      periodType: PeriodType.WEEKLY,
      periodYear: 2026,
      periodUnit: 42,
      suspectedCases: 10,
      confirmedCases: 3,
    };

    it('should throw NotFoundException if disease is not found', async () => {
      diseaseRepository.findOne.mockResolvedValue(null);

      await expect(
        service.createReport(mockOrgId, validDto, mockActor),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if county is not found', async () => {
      diseaseRepository.findOne.mockResolvedValue(mockDisease);
      countyRepository.findOne.mockResolvedValue(null);

      await expect(
        service.createReport(mockOrgId, validDto, mockActor),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException if report for period already exists', async () => {
      diseaseRepository.findOne.mockResolvedValue(mockDisease);
      countyRepository.findOne.mockResolvedValue(mockCounty);
      reportRepository.findOne.mockResolvedValue(mockReport);

      await expect(
        service.createReport(mockOrgId, validDto, mockActor),
      ).rejects.toThrow(ConflictException);
    });

    it('should successfully create report and record audit log', async () => {
      diseaseRepository.findOne.mockResolvedValue(mockDisease);
      countyRepository.findOne.mockResolvedValue(mockCounty);
      reportRepository.findOne.mockResolvedValue(null);

      const result = await service.createReport(mockOrgId, validDto, mockActor);

      expect(result).toBeDefined();
      expect(result.id).toBe('rep-001');
      expect(auditLogsService.record).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: mockOrgId,
          actorUserId: mockActor.userId,
          action: 'SURVEILLANCE_REPORT_SUBMITTED',
          targetType: 'SURVEILLANCE_REPORT',
        }),
        expect.anything(),
      );
    });
  });

  describe('findReportById', () => {
    it('should return report if found', async () => {
      reportRepository.findOne.mockResolvedValue(mockReport);

      const result = await service.findReportById(mockOrgId, 'rep-001');
      expect(result).toEqual(mockReport);
    });

    it('should throw NotFoundException if report not found', async () => {
      reportRepository.findOne.mockResolvedValue(null);

      await expect(
        service.findReportById(mockOrgId, 'rep-001'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('reviewReport', () => {
    it('should throw BadRequestException if report is already verified', async () => {
      const alreadyVerified = {
        ...mockReport,
        status: SurveillanceReportStatus.VERIFIED,
      };

      dataSource.transaction.mockImplementation(async (callback: (manager: EntityManager) => Promise<any>) => {
        const mockManager = {
          getRepository: jest.fn().mockReturnValue({
            findOne: jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue(alreadyVerified),
          }),
        } as unknown as EntityManager;
        return callback(mockManager);
      });

      await expect(
        service.reviewReport(
          mockOrgId,
          'rep-001',
          { status: SurveillanceReportStatus.VERIFIED },
          mockActor,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should verify report and record audit event', async () => {
      const pendingReport = {
        ...mockReport,
        status: SurveillanceReportStatus.SUBMITTED,
      };

      dataSource.transaction.mockImplementation(async (callback: (manager: EntityManager) => Promise<any>) => {
        const mockManager = {
          getRepository: jest.fn().mockReturnValue({
            findOne: jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue(pendingReport),
            save: jest.fn().mockImplementation(async (r) => r),
          }),
        } as unknown as EntityManager;
        return callback(mockManager);
      });

      const result = await service.reviewReport(
        mockOrgId,
        'rep-001',
        { status: SurveillanceReportStatus.VERIFIED },
        mockActor,
      );

      expect(result.status).toBe(SurveillanceReportStatus.VERIFIED);
      expect(auditLogsService.record).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: mockOrgId,
          actorUserId: mockActor.userId,
          action: 'SURVEILLANCE_REPORT_VERIFIED',
        }),
        expect.anything(),
      );
    });
  });

  describe('findReports', () => {
    it('should return the frontend pagination contract', async () => {
      const qb: any = {};
      for (const method of [
        'leftJoinAndSelect', 'where', 'orderBy',
        'addOrderBy', 'skip', 'take',
      ]) {
        qb[method] = jest.fn().mockReturnValue(qb);
      }
      qb.getManyAndCount = jest.fn().mockResolvedValue([[mockReport], 12]);

      reportRepository.createQueryBuilder.mockReturnValue(qb);

      const result = await service.findReports(
        mockOrgId,
        { page: 2, limit: 5 } as any,
      );

      expect(result).toEqual({
        items: [mockReport],
        total: 12,
        page: 2,
        limit: 5,
        totalPages: 3,
      });
      expect(qb.skip).toHaveBeenCalledWith(5);
      expect(qb.take).toHaveBeenCalledWith(5);
    });
  });});


