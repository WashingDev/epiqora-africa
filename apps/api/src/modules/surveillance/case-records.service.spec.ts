import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

import { CaseRecordsService } from './case-records.service';
import { CaseRecord } from './entities/case-record.entity';
import { Disease } from '../diseases/entities/disease.entity';
import { County } from '../geography/entities/county.entity';
import { SubCounty } from '../geography/entities/sub-county.entity';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CaseClassification } from './enums/case-classification.enum';
import { CaseOutcome } from './enums/case-outcome.enum';
import { Sex } from './enums/sex.enum';
import { IngestionSource } from './enums/ingestion-source.enum';
import { CaseReviewStatus } from './enums/case-review-status.enum';

describe('CaseRecordsService', () => {
  let service: CaseRecordsService;
  let dataSource: { transaction: jest.Mock<(...args: any[]) => Promise<any>> };
  let auditLogsService: { record: jest.Mock<(...args: any[]) => Promise<any>> };
  let caseRecordRepository: { findOne: jest.Mock<(...args: any[]) => Promise<Partial<CaseRecord> | null>>; createQueryBuilder: jest.Mock<(...args: any[]) => any> };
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

  const mockSubCounty: Partial<SubCounty> = {
    id: 'sub-047-wst',
    countyId: 'cnt-047',
    code: '047-WST',
    name: 'Westlands',
  };

  const mockCaseRecord: Partial<CaseRecord> = {
    id: 'case-001',
    organizationId: mockOrgId,
    diseaseId: 'dis-001',
    countyId: 'cnt-047',
    caseTrackingId: 'TRK-001',
    symptomOnsetDate: '2026-10-01',
    reportingDate: '2026-10-02',
    classification: CaseClassification.SUSPECTED,
    outcome: CaseOutcome.ACTIVE_UNDER_TREATMENT,
    sex: Sex.MALE,
    specimenCollected: false,
    labConfirmed: false,
    ingestionSource: IngestionSource.PORTAL_WEB,
    reviewStatus: CaseReviewStatus.PENDING,
    reviewedByUserId: null,
    reviewedByMembershipId: null,
    reviewedAt: null,
    reviewNotes: null,
    rejectionReason: null,
  };

  beforeEach(async () => {
    caseRecordRepository = {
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
            create: jest.fn<(...args: any[]) => any>().mockImplementation((dto: any) => ({ ...dto, id: 'case-001' })),
            save: jest.fn().mockImplementation(async (entity) => entity),
            findOne: jest.fn<(...args: any[]) => Promise<any>>(),
          }),
        } as unknown as EntityManager;
        return callback(mockManager);
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CaseRecordsService,
        { provide: DataSource, useValue: dataSource },
        { provide: AuditLogsService, useValue: auditLogsService },
        { provide: getRepositoryToken(CaseRecord), useValue: caseRecordRepository },
        { provide: getRepositoryToken(Disease), useValue: diseaseRepository },
        { provide: getRepositoryToken(County), useValue: countyRepository },
        { provide: getRepositoryToken(SubCounty), useValue: subCountyRepository },
      ],
    }).compile();

    service = module.get<CaseRecordsService>(CaseRecordsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createCaseRecord', () => {
    const validDto = {
      diseaseId: 'dis-001',
      countyId: 'cnt-047',
      caseTrackingId: 'TRK-001',
      symptomOnsetDate: '2026-10-01',
      reportingDate: '2026-10-02',
    };

    it('should throw BadRequestException if symptom onset date is after reporting date', async () => {
      const invalidDto = {
        ...validDto,
        symptomOnsetDate: '2026-10-05',
        reportingDate: '2026-10-02',
      };

      await expect(
        service.createCaseRecord(mockOrgId, invalidDto, mockActor),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if disease is not found', async () => {
      diseaseRepository.findOne.mockResolvedValue(null);

      await expect(
        service.createCaseRecord(mockOrgId, validDto, mockActor),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if county is not found', async () => {
      diseaseRepository.findOne.mockResolvedValue(mockDisease);
      countyRepository.findOne.mockResolvedValue(null);

      await expect(
        service.createCaseRecord(mockOrgId, validDto, mockActor),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if sub-county does not belong to county', async () => {
      diseaseRepository.findOne.mockResolvedValue(mockDisease);
      countyRepository.findOne.mockResolvedValue(mockCounty);
      subCountyRepository.findOne.mockResolvedValue(null);

      await expect(
        service.createCaseRecord(
          mockOrgId,
          { ...validDto, subCountyId: 'invalid-sub' },
          mockActor,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should accept valid sub-county belonging to the county', async () => {
      diseaseRepository.findOne.mockResolvedValue(mockDisease);
      countyRepository.findOne.mockResolvedValue(mockCounty);
      subCountyRepository.findOne.mockResolvedValue(mockSubCounty);
      caseRecordRepository.findOne.mockResolvedValue(null);

      const result = await service.createCaseRecord(
        mockOrgId,
        { ...validDto, subCountyId: mockSubCounty.id },
        mockActor,
      );

      expect(result).toBeDefined();
      expect(subCountyRepository.findOne).toHaveBeenCalledWith({
        where: { id: mockSubCounty.id, countyId: validDto.countyId },
      });
    });

    it('should throw ConflictException if caseTrackingId exists in organization', async () => {
      diseaseRepository.findOne.mockResolvedValue(mockDisease);
      countyRepository.findOne.mockResolvedValue(mockCounty);
      caseRecordRepository.findOne.mockResolvedValue(mockCaseRecord);

      await expect(
        service.createCaseRecord(mockOrgId, validDto, mockActor),
      ).rejects.toThrow(ConflictException);
    });

    it('should successfully create case record and log audit event', async () => {
      diseaseRepository.findOne.mockResolvedValue(mockDisease);
      countyRepository.findOne.mockResolvedValue(mockCounty);
      caseRecordRepository.findOne.mockResolvedValue(null);

      const result = await service.createCaseRecord(mockOrgId, validDto, mockActor);

      expect(result).toBeDefined();
      expect(result.id).toBe('case-001');
      expect(auditLogsService.record).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: mockOrgId,
          actorUserId: mockActor.userId,
          action: 'CASE_RECORD_CREATED',
          targetType: 'CASE_RECORD',
        }),
        expect.anything(),
      );
    });
  });

  describe('findCaseRecordById', () => {
    it('should return record if found in the specified organization', async () => {
      caseRecordRepository.findOne.mockResolvedValue(mockCaseRecord);

      const result = await service.findCaseRecordById(mockOrgId, 'case-001');
      expect(result).toEqual(mockCaseRecord);
      expect(caseRecordRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'case-001', organizationId: mockOrgId },
        relations: { disease: true, county: true, subCounty: true },
      });
    });

    it('should throw NotFoundException if record not found or belongs to another organization', async () => {
      caseRecordRepository.findOne.mockResolvedValue(null);

      await expect(
        service.findCaseRecordById(mockOrgId, 'case-001'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateCaseRecord', () => {
    it('should log CASE_STATUS_RECLASSIFIED if classification changed', async () => {
      const existingRecord = {
        ...mockCaseRecord,
        classification: CaseClassification.SUSPECTED,
      };

      dataSource.transaction.mockImplementation(async (callback: (manager: EntityManager) => Promise<any>) => {
        const mockManager = {
          getRepository: jest.fn().mockReturnValue({
            findOne: jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue(existingRecord),
            save: jest.fn().mockImplementation(async (e) => e),
          }),
        } as unknown as EntityManager;
        return callback(mockManager);
      });

      const result = await service.updateCaseRecord(
        mockOrgId,
        'case-001',
        { classification: CaseClassification.CONFIRMED, labConfirmed: true },
        mockActor,
      );

      expect(result.classification).toBe(CaseClassification.CONFIRMED);
      expect(auditLogsService.record).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: mockOrgId,
          actorUserId: mockActor.userId,
          action: 'CASE_STATUS_RECLASSIFIED',
          metadata: expect.objectContaining({
            previousClassification: CaseClassification.SUSPECTED,
            newClassification: CaseClassification.CONFIRMED,
          }),
        }),
        expect.anything(),
      );
    });

    it('should log CASE_RECORD_UPDATED if classification did not change', async () => {
      const existingRecord = {
        ...mockCaseRecord,
        notes: 'initial note',
      };

      dataSource.transaction.mockImplementation(async (callback: (manager: EntityManager) => Promise<any>) => {
        const mockManager = {
          getRepository: jest.fn().mockReturnValue({
            findOne: jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue(existingRecord),
            save: jest.fn().mockImplementation(async (e) => e),
          }),
        } as unknown as EntityManager;
        return callback(mockManager);
      });

      await service.updateCaseRecord(
        mockOrgId,
        'case-001',
        { notes: 'updated note' },
        mockActor,
      );

      expect(auditLogsService.record).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: mockOrgId,
          actorUserId: mockActor.userId,
          action: 'CASE_RECORD_UPDATED',
        }),
        expect.anything(),
      );
    });
    it('should return a rejected case to pending when corrected and resubmitted', async () => {
      const existingRecord = {
        ...mockCaseRecord,
        reviewStatus: CaseReviewStatus.REJECTED,
        reviewedByUserId: 'previous-reviewer',
        reviewedByMembershipId: 'previous-membership',
        reviewedAt: new Date('2026-12-20T10:00:00Z'),
        reviewNotes: 'Previous review notes',
        rejectionReason: 'Missing required documentation.',
      };

      dataSource.transaction.mockImplementation(async (callback: (manager: EntityManager) => Promise<any>) => {
        const mockManager = {
          getRepository: jest.fn().mockReturnValue({
            findOne: jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue(existingRecord),
            save: jest.fn().mockImplementation(async (entity) => entity),
          }),
        } as unknown as EntityManager;
        return callback(mockManager);
      });

      const result = await service.updateCaseRecord(
        mockOrgId,
        'case-001',
        { notes: 'Documentation corrected and resubmitted.' },
        mockActor,
      );

      expect(result.reviewStatus).toBe(CaseReviewStatus.PENDING);
      expect(result.reviewedByUserId).toBeNull();
      expect(result.reviewedByMembershipId).toBeNull();
      expect(result.reviewedAt).toBeNull();
      expect(result.reviewNotes).toBeNull();
      expect(result.rejectionReason).toBeNull();

      expect(auditLogsService.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CASE_RECORD_RESUBMITTED',
          metadata: expect.objectContaining({
            previousReviewStatus: CaseReviewStatus.REJECTED,
            previousRejectionReason: 'Missing required documentation.',
          }),
        }),
        expect.anything(),
      );
    });

    it('should reopen a verified case for review when edited', async () => {
      const existingRecord = {
        ...mockCaseRecord,
        reviewStatus: CaseReviewStatus.VERIFIED,
        reviewedByUserId: 'previous-reviewer',
        reviewedByMembershipId: 'previous-membership',
        reviewedAt: new Date('2026-12-20T10:00:00Z'),
        reviewNotes: 'Previously verified.',
        rejectionReason: null,
      };

      dataSource.transaction.mockImplementation(async (callback: (manager: EntityManager) => Promise<any>) => {
        const mockManager = {
          getRepository: jest.fn().mockReturnValue({
            findOne: jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue(existingRecord),
            save: jest.fn().mockImplementation(async (entity) => entity),
          }),
        } as unknown as EntityManager;
        return callback(mockManager);
      });

      const result = await service.updateCaseRecord(
        mockOrgId,
        'case-001',
        { notes: 'Additional information added.' },
        mockActor,
      );

      expect(result.reviewStatus).toBe(CaseReviewStatus.PENDING);
      expect(result.reviewedByUserId).toBeNull();
      expect(result.reviewedByMembershipId).toBeNull();
      expect(result.reviewedAt).toBeNull();
      expect(result.reviewNotes).toBeNull();

      expect(auditLogsService.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CASE_RECORD_REOPENED_FOR_REVIEW',
          metadata: expect.objectContaining({
            previousReviewStatus: CaseReviewStatus.VERIFIED,
          }),
        }),
        expect.anything(),
      );
    });
  });

  describe('reviewCaseRecord', () => {
    const createReviewTransaction = (record: any) => {
      dataSource.transaction.mockImplementation(async (callback: (manager: EntityManager) => Promise<any>) => {
        const mockManager = {
          getRepository: jest.fn().mockReturnValue({
            findOne: jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue(record),
            save: jest.fn().mockImplementation(async (entity) => entity),
          }),
        } as unknown as EntityManager;

        return callback(mockManager);
      });
    };

    it('should verify a pending case and record reviewer details', async () => {
      const record = {
        ...mockCaseRecord,
        reviewStatus: CaseReviewStatus.PENDING,
      };

      createReviewTransaction(record);

      const result = await service.reviewCaseRecord(
        mockOrgId,
        'case-001',
        { status: CaseReviewStatus.VERIFIED },
        mockActor,
      );

      expect(result.reviewStatus).toBe(CaseReviewStatus.VERIFIED);
      expect(result.reviewedByUserId).toBe(mockActor.userId);
      expect(result.reviewedByMembershipId).toBe(mockActor.membershipId);
      expect(result.reviewedAt).toBeInstanceOf(Date);
      expect(result.rejectionReason).toBeNull();

      expect(auditLogsService.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CASE_RECORD_VERIFIED',
          targetType: 'CASE_RECORD',
          targetId: 'case-001',
        }),
        expect.anything(),
      );
    });

    it('should reject a pending case and preserve the rejection reason', async () => {
      const record = {
        ...mockCaseRecord,
        reviewStatus: CaseReviewStatus.PENDING,
      };

      createReviewTransaction(record);

      const result = await service.reviewCaseRecord(
        mockOrgId,
        'case-001',
        {
          status: CaseReviewStatus.REJECTED,
          rejectionReason: 'Missing required laboratory documentation.',
        },
        mockActor,
      );

      expect(result.reviewStatus).toBe(CaseReviewStatus.REJECTED);
      expect(result.rejectionReason).toBe(
        'Missing required laboratory documentation.',
      );

      expect(auditLogsService.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CASE_RECORD_REJECTED',
          metadata: expect.objectContaining({
            rejectionReason: 'Missing required laboratory documentation.',
          }),
        }),
        expect.anything(),
      );
    });

    it('should reject a second review when the case is no longer pending', async () => {
      const record = {
        ...mockCaseRecord,
        reviewStatus: CaseReviewStatus.VERIFIED,
      };

      createReviewTransaction(record);

      await expect(
        service.reviewCaseRecord(
          mockOrgId,
          'case-001',
          { status: CaseReviewStatus.REJECTED, rejectionReason: 'Incorrect data.' },
          mockActor,
        ),
      ).rejects.toThrow(ConflictException);

      expect(auditLogsService.record).not.toHaveBeenCalled();
    });
  });
  describe('findCaseRecords', () => {
    it('should return the frontend pagination contract', async () => {
      const qb: any = {};
      for (const method of [
        'leftJoinAndSelect', 'where', 'orderBy',
        'addOrderBy', 'skip', 'take',
      ]) {
        qb[method] = jest.fn().mockReturnValue(qb);
      }
      qb.getManyAndCount = jest.fn().mockResolvedValue([[mockCaseRecord], 12]);

      caseRecordRepository.createQueryBuilder.mockReturnValue(qb);

      const result = await service.findCaseRecords(
        mockOrgId,
        { page: 2, limit: 5 } as any,
      );

      expect(result).toEqual({
        items: [mockCaseRecord],
        total: 12,
        page: 2,
        limit: 5,
        totalPages: 3,
      });
      expect(qb.skip).toHaveBeenCalledWith(5);
      expect(qb.take).toHaveBeenCalledWith(5);
    });
  });});
