import {
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { GUARDS_METADATA } from '@nestjs/common/constants';

import { NativeSessionGuard } from '../auth/guards/native-session/native-session.guard';
import { CsrfGuard } from '../auth/guards/csrf/csrf.guard';
import { NativeOrganizationContextGuard } from '../auth/guards/native-organization-context/native-organization-context.guard';
import { PermissionsGuard } from '../roles/guards/permissions/permissions.guard';
import { REQUIRED_PERMISSIONS_KEY } from '../roles/decorators/require-permissions.decorator';
import { SurveillanceController } from './surveillance.controller';
import { CaseRecordsService } from './case-records.service';
import { SurveillanceReportsService } from './surveillance-reports.service';
import { CaseClassification } from './enums/case-classification.enum';
import { PeriodType } from './enums/period-type.enum';
import { SurveillanceReportStatus } from './enums/surveillance-report-status.enum';

describe('SurveillanceController', () => {
  let controller: SurveillanceController;

  const caseRecordsService = {
    findCaseRecords: jest.fn<
      (organizationId: string, query: any) => Promise<any>
    >(),
    createCaseRecord: jest.fn<
      (organizationId: string, dto: any, actor: any) => Promise<any>
    >(),
    findCaseRecordById: jest.fn<
      (organizationId: string, id: string) => Promise<any>
    >(),
    updateCaseRecord: jest.fn<
      (organizationId: string, id: string, dto: any, actor: any) => Promise<any>
    >(),
  };

  const surveillanceReportsService = {
    findReports: jest.fn<
      (organizationId: string, query: any) => Promise<any>
    >(),
    createReport: jest.fn<
      (organizationId: string, dto: any, actor: any) => Promise<any>
    >(),
    findReportById: jest.fn<
      (organizationId: string, id: string) => Promise<any>
    >(),
    reviewReport: jest.fn<
      (organizationId: string, id: string, dto: any, actor: any) => Promise<any>
    >(),
  };

  const mockOrgId = '550e8400-e29b-41d4-a716-446655440000';
  const mockRequest = {
    user: { id: 'test-user-123' },
    organizationContext: {
      organizationId: mockOrgId,
      membershipId: 'test-membership-456',
    },
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();

    controller = new SurveillanceController(
      caseRecordsService as unknown as CaseRecordsService,
      surveillanceReportsService as unknown as SurveillanceReportsService,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should apply NativeSessionGuard, NativeOrganizationContextGuard, and PermissionsGuard to the controller', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, SurveillanceController);

    expect(guards).toEqual([
      NativeSessionGuard,
      NativeOrganizationContextGuard,
      PermissionsGuard,
    ]);
  });

  // ==========================================
  // CASE RECORDS (LINELISTS)
  // ==========================================

  describe('findCases', () => {
    it('should require surveillance.read permission', () => {
      const permissions = Reflect.getMetadata(
        REQUIRED_PERMISSIONS_KEY,
        SurveillanceController.prototype.findCases,
      );

      expect(permissions).toEqual(['surveillance.read']);
    });

    it('should delegate to caseRecordsService.findCaseRecords with organization context', async () => {
      const query = { classification: CaseClassification.CONFIRMED };
      const expected = { items: [], total: 0, page: 1, limit: 20, totalPages: 0 };
      caseRecordsService.findCaseRecords.mockResolvedValue(expected);

      const result = await controller.findCases(mockRequest, query as any);

      expect(result).toEqual(expected);
      expect(caseRecordsService.findCaseRecords).toHaveBeenCalledWith(mockOrgId, query);
    });
  });

  describe('createCase', () => {
    it('should apply CsrfGuard and require surveillance.submit permission', () => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        SurveillanceController.prototype.createCase,
      );
      const permissions = Reflect.getMetadata(
        REQUIRED_PERMISSIONS_KEY,
        SurveillanceController.prototype.createCase,
      );

      expect(guards).toEqual([CsrfGuard]);
      expect(permissions).toEqual(['surveillance.submit']);
    });

    it('should delegate to caseRecordsService.createCaseRecord with organization and actor context', async () => {
      const dto = {
        diseaseId: 'dis-1',
        countyId: 'cnt-1',
        caseTrackingId: 'TRK-1',
        symptomOnsetDate: '2026-10-01',
        reportingDate: '2026-10-02',
      };
      const expected = { id: 'case-001', ...dto };
      caseRecordsService.createCaseRecord.mockResolvedValue(expected);

      const result = await controller.createCase(mockRequest, dto as any);

      expect(result).toEqual(expected);
      expect(caseRecordsService.createCaseRecord).toHaveBeenCalledWith(
        mockOrgId,
        dto,
        {
          userId: 'test-user-123',
          membershipId: 'test-membership-456',
        },
      );
    });
  });

  describe('findCaseById', () => {
    it('should require surveillance.read permission', () => {
      const permissions = Reflect.getMetadata(
        REQUIRED_PERMISSIONS_KEY,
        SurveillanceController.prototype.findCaseById,
      );

      expect(permissions).toEqual(['surveillance.read']);
    });

    it('should delegate to caseRecordsService.findCaseRecordById', async () => {
      const expected = { id: 'case-001' };
      caseRecordsService.findCaseRecordById.mockResolvedValue(expected);

      const result = await controller.findCaseById(mockRequest, 'case-001');

      expect(result).toEqual(expected);
      expect(caseRecordsService.findCaseRecordById).toHaveBeenCalledWith(
        mockOrgId,
        'case-001',
      );
    });
  });

  describe('updateCase', () => {
    it('should apply CsrfGuard and require surveillance.submit permission', () => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        SurveillanceController.prototype.updateCase,
      );
      const permissions = Reflect.getMetadata(
        REQUIRED_PERMISSIONS_KEY,
        SurveillanceController.prototype.updateCase,
      );

      expect(guards).toEqual([CsrfGuard]);
      expect(permissions).toEqual(['surveillance.submit']);
    });

    it('should delegate to caseRecordsService.updateCaseRecord with actor context', async () => {
      const dto = { classification: CaseClassification.CONFIRMED };
      const expected = { id: 'case-001', classification: CaseClassification.CONFIRMED };
      caseRecordsService.updateCaseRecord.mockResolvedValue(expected);

      const result = await controller.updateCase(mockRequest, 'case-001', dto as any);

      expect(result).toEqual(expected);
      expect(caseRecordsService.updateCaseRecord).toHaveBeenCalledWith(
        mockOrgId,
        'case-001',
        dto,
        {
          userId: 'test-user-123',
          membershipId: 'test-membership-456',
        },
      );
    });
  });

  // ==========================================
  // PERIODIC SURVEILLANCE REPORTS
  // ==========================================

  describe('findReports', () => {
    it('should require surveillance.read permission', () => {
      const permissions = Reflect.getMetadata(
        REQUIRED_PERMISSIONS_KEY,
        SurveillanceController.prototype.findReports,
      );

      expect(permissions).toEqual(['surveillance.read']);
    });

    it('should delegate to surveillanceReportsService.findReports', async () => {
      const query = { periodType: PeriodType.WEEKLY };
      const expected = { items: [], total: 0, page: 1, limit: 20, totalPages: 0 };
      surveillanceReportsService.findReports.mockResolvedValue(expected);

      const result = await controller.findReports(mockRequest, query as any);

      expect(result).toEqual(expected);
      expect(surveillanceReportsService.findReports).toHaveBeenCalledWith(mockOrgId, query);
    });
  });

  describe('createReport', () => {
    it('should apply CsrfGuard and require surveillance.submit permission', () => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        SurveillanceController.prototype.createReport,
      );
      const permissions = Reflect.getMetadata(
        REQUIRED_PERMISSIONS_KEY,
        SurveillanceController.prototype.createReport,
      );

      expect(guards).toEqual([CsrfGuard]);
      expect(permissions).toEqual(['surveillance.submit']);
    });

    it('should delegate to surveillanceReportsService.createReport', async () => {
      const dto = {
        diseaseId: 'dis-1',
        countyId: 'cnt-1',
        periodType: PeriodType.WEEKLY,
        periodYear: 2026,
        periodUnit: 42,
      };
      const expected = { id: 'rep-001', ...dto };
      surveillanceReportsService.createReport.mockResolvedValue(expected);

      const result = await controller.createReport(mockRequest, dto as any);

      expect(result).toEqual(expected);
      expect(surveillanceReportsService.createReport).toHaveBeenCalledWith(
        mockOrgId,
        dto,
        {
          userId: 'test-user-123',
          membershipId: 'test-membership-456',
        },
      );
    });
  });

  describe('findReportById', () => {
    it('should require surveillance.read permission', () => {
      const permissions = Reflect.getMetadata(
        REQUIRED_PERMISSIONS_KEY,
        SurveillanceController.prototype.findReportById,
      );

      expect(permissions).toEqual(['surveillance.read']);
    });

    it('should delegate to surveillanceReportsService.findReportById', async () => {
      const expected = { id: 'rep-001' };
      surveillanceReportsService.findReportById.mockResolvedValue(expected);

      const result = await controller.findReportById(mockRequest, 'rep-001');

      expect(result).toEqual(expected);
      expect(surveillanceReportsService.findReportById).toHaveBeenCalledWith(
        mockOrgId,
        'rep-001',
      );
    });
  });

  describe('reviewReport', () => {
    it('should apply CsrfGuard and require data_quality.review permission', () => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        SurveillanceController.prototype.reviewReport,
      );
      const permissions = Reflect.getMetadata(
        REQUIRED_PERMISSIONS_KEY,
        SurveillanceController.prototype.reviewReport,
      );

      expect(guards).toEqual([CsrfGuard]);
      expect(permissions).toEqual(['data_quality.review']);
    });

    it('should delegate to surveillanceReportsService.reviewReport', async () => {
      const dto = { status: SurveillanceReportStatus.VERIFIED };
      const expected = { id: 'rep-001', status: SurveillanceReportStatus.VERIFIED };
      surveillanceReportsService.reviewReport.mockResolvedValue(expected);

      const result = await controller.reviewReport(mockRequest, 'rep-001', dto as any);

      expect(result).toEqual(expected);
      expect(surveillanceReportsService.reviewReport).toHaveBeenCalledWith(
        mockOrgId,
        'rep-001',
        dto,
        {
          userId: 'test-user-123',
          membershipId: 'test-membership-456',
        },
      );
    });
  });
});
