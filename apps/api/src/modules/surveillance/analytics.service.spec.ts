import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';

import { AnalyticsService } from './analytics.service';

describe('AnalyticsService', () => {
  let service: AnalyticsService;
  let dataSource: {
    query: jest.Mock<(...args: any[]) => Promise<any>>;
  };

  const organizationId = 'org-1111-2222-3333';

  beforeEach(async () => {
    dataSource = {
      query: jest.fn<(...args: any[]) => Promise<any>>(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = module.get<AnalyticsService>(AnalyticsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should execute five organization-scoped analytics queries', async () => {
    dataSource.query
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    await service.getOrganizationAnalytics(organizationId);

    expect(dataSource.query).toHaveBeenCalledTimes(5);

    for (const call of dataSource.query.mock.calls) {
      expect(call[1]).toEqual([organizationId]);
    }
  });

  it('should restrict epidemiological queries to verified records', async () => {
    dataSource.query
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    await service.getOrganizationAnalytics(organizationId);

    const epidemiologicalQueryIndexes = [0, 2, 3, 4];

    for (const index of epidemiologicalQueryIndexes) {
      expect(dataSource.query.mock.calls[index][0]).toContain(
        "review_status = 'VERIFIED'",
      );
    }
  });

  it('should count pending, verified and rejected records separately', async () => {
    dataSource.query
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([
        { pending: '4', verified: '12', rejected: '2' },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const result = await service.getOrganizationAnalytics(organizationId);

    expect(result.dataQuality).toEqual({
      pending: 4,
      verified: 12,
      rejected: 2,
    });

    const qualityQuery = dataSource.query.mock.calls[1][0] as string;

    expect(qualityQuery).toContain("review_status = 'PENDING'");
    expect(qualityQuery).toContain("review_status = 'VERIFIED'");
    expect(qualityQuery).toContain("review_status = 'REJECTED'");
    expect(qualityQuery).toContain('WHERE organization_id = $1');
    expect(qualityQuery).not.toContain(
      "AND review_status = 'VERIFIED'",
    );
  });

  it('should map summary, classification and outcome counts to numbers', async () => {
    dataSource.query
      .mockResolvedValueOnce([
        {
          total_verified_cases: '25',
          suspected: '8',
          probable: '5',
          confirmed: '10',
          discarded: '2',
          active_under_treatment: '7',
          recovered: '12',
          deaths: '3',
          referred: '2',
          unknown: '1',
          lab_confirmed_cases: '9',
        },
      ])
      .mockResolvedValueOnce([
        { pending: '2', verified: '25', rejected: '1' },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const result = await service.getOrganizationAnalytics(organizationId);

    expect(result.summary).toEqual({
      totalVerifiedCases: 25,
      labConfirmedCases: 9,
    });

    expect(result.classification).toEqual({
      suspected: 8,
      probable: 5,
      confirmed: 10,
      discarded: 2,
    });

    expect(result.outcomes).toEqual({
      activeUnderTreatment: 7,
      recovered: 12,
      deaths: 3,
      referred: 2,
      unknown: 1,
    });
  });

  it('should map disease, county and monthly trend aggregations', async () => {
    dataSource.query
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([
        {
          disease_id: 'disease-1',
          disease_code: 'CHOLERA',
          disease_name: 'Cholera',
          total_cases: '14',
        },
      ])
      .mockResolvedValueOnce([
        {
          county_id: 'county-47',
          county_code: '047',
          county_name: 'Nairobi',
          total_cases: '14',
        },
      ])
      .mockResolvedValueOnce([
        { month: '2026-01', total_cases: '0' },
        { month: '2026-02', total_cases: '14' },
      ]);

    const result = await service.getOrganizationAnalytics(organizationId);

    expect(result.byDisease).toEqual([
      {
        diseaseId: 'disease-1',
        diseaseCode: 'CHOLERA',
        diseaseName: 'Cholera',
        totalCases: 14,
      },
    ]);

    expect(result.byCounty).toEqual([
      {
        countyId: 'county-47',
        countyCode: '047',
        countyName: 'Nairobi',
        totalCases: 14,
      },
    ]);

    expect(result.monthlyTrend).toEqual([
      { month: '2026-01', totalCases: 0 },
      { month: '2026-02', totalCases: 14 },
    ]);
  });

  it('should return zero for missing or invalid numeric values', async () => {
    dataSource.query
      .mockResolvedValueOnce([
        {
          total_verified_cases: null,
          lab_confirmed_cases: 'invalid',
          suspected: undefined,
        },
      ])
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const result = await service.getOrganizationAnalytics(organizationId);

    expect(result.summary).toEqual({
      totalVerifiedCases: 0,
      labConfirmedCases: 0,
    });

    expect(result.classification.suspected).toBe(0);
  });

  it('should return empty arrays when no disease, county or trend rows exist', async () => {
    dataSource.query
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const result = await service.getOrganizationAnalytics(organizationId);

    expect(result.byDisease).toEqual([]);
    expect(result.byCounty).toEqual([]);
    expect(result.monthlyTrend).toEqual([]);
  });
});