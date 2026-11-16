import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { CaseRecord } from '../entities/case-record.entity';
import { SurveillanceReport } from '../entities/surveillance-report.entity';
import { Disease } from '../../diseases/entities/disease.entity';
import { County } from '../../geography/entities/county.entity';
import { SubCounty } from '../../geography/entities/sub-county.entity';
import { CaseClassification } from '../enums/case-classification.enum';
import { CaseOutcome } from '../enums/case-outcome.enum';
import { Sex } from '../enums/sex.enum';
import { IngestionSource } from '../enums/ingestion-source.enum';
import { PeriodType } from '../enums/period-type.enum';
import { SurveillanceReportStatus } from '../enums/surveillance-report-status.enum';

@Injectable()
export class SyntheticSurveillanceSeeder {
  private readonly logger = new Logger(SyntheticSurveillanceSeeder.name);

  constructor(
    @InjectRepository(CaseRecord)
    private readonly caseRecordRepository: Repository<CaseRecord>,
    @InjectRepository(SurveillanceReport)
    private readonly reportRepository: Repository<SurveillanceReport>,
    @InjectRepository(Disease)
    private readonly diseaseRepository: Repository<Disease>,
    @InjectRepository(County)
    private readonly countyRepository: Repository<County>,
    @InjectRepository(SubCounty)
    private readonly subCountyRepository: Repository<SubCounty>,
  ) {}

  async seedForOrganization(
    organizationId: string,
    actorUserId: string,
  ): Promise<{ casesCount: number; reportsCount: number }> {
    this.logger.log(`Seeding synthetic surveillance data for organization: ${organizationId}`);

    // Lookup reference entities
    const cholera = await this.diseaseRepository.findOne({ where: { code: 'CHOLERA' } });
    const mpox = await this.diseaseRepository.findOne({ where: { code: 'MPOX' } });
    const malaria = await this.diseaseRepository.findOne({ where: { code: 'MALARIA' } });

    const nairobi = await this.countyRepository.findOne({ where: { code: '047' } });
    const garissa = await this.countyRepository.findOne({ where: { code: '007' } });
    const busia = await this.countyRepository.findOne({ where: { code: '040' } });

    if (!cholera || !mpox || !malaria || !nairobi || !garissa || !busia) {
      this.logger.warn('Prerequisite diseases or counties not found. Skipping synthetic seed.');
      return { casesCount: 0, reportsCount: 0 };
    }

    const westlands = await this.subCountyRepository.findOne({
      where: { countyId: nairobi.id, code: '047-WST' },
    });
    const kibra = await this.subCountyRepository.findOne({
      where: { countyId: nairobi.id, code: '047-KBR' },
    });
    const garissaTown = await this.subCountyRepository.findOne({
      where: { countyId: garissa.id, code: '007-GTW' },
    });
    const matayos = await this.subCountyRepository.findOne({
      where: { countyId: busia.id, code: '040-MTY' },
    });

    // 1. Synthetic Case Linelist
    const syntheticCases: Partial<CaseRecord>[] = [
      // Nairobi Cholera Outbreak Cluster
      {
        organizationId,
        diseaseId: cholera.id,
        countyId: nairobi.id,
        subCountyId: kibra?.id ?? null,
        caseTrackingId: `SYN-CHO-NBI-001`,
        facilityName: 'Mbagathi County Hospital',
        ageYears: 28,
        sex: Sex.MALE,
        isPregnant: false,
        symptomOnsetDate: '2026-10-20',
        facilityPresentationDate: '2026-10-21',
        reportingDate: '2026-10-21',
        classification: CaseClassification.CONFIRMED,
        outcome: CaseOutcome.RECOVERED,
        specimenCollected: true,
        specimenCollectionDate: '2026-10-21',
        labTestType: 'Stool Culture & PCR',
        labResultDate: '2026-10-23',
        labConfirmed: true,
        ingestionSource: IngestionSource.PORTAL_WEB,
        createdByUserId: actorUserId,
        notes: 'Index cluster patient presenting with severe dehydration and rice-water stool.',
      },
      {
        organizationId,
        diseaseId: cholera.id,
        countyId: nairobi.id,
        subCountyId: kibra?.id ?? null,
        caseTrackingId: `SYN-CHO-NBI-002`,
        facilityName: 'Kibera Community Health Centre',
        ageYears: 5,
        sex: Sex.FEMALE,
        isPregnant: false,
        symptomOnsetDate: '2026-10-22',
        facilityPresentationDate: '2026-10-22',
        reportingDate: '2026-10-23',
        classification: CaseClassification.CONFIRMED,
        outcome: CaseOutcome.ACTIVE_UNDER_TREATMENT,
        specimenCollected: true,
        specimenCollectionDate: '2026-10-22',
        labTestType: 'RDT & Culture',
        labResultDate: '2026-10-24',
        labConfirmed: true,
        ingestionSource: IngestionSource.FIELD_MOBILE_SYNC,
        createdByUserId: actorUserId,
        notes: 'Household contact of SYN-CHO-NBI-001. Admitted for IV rehydration.',
      },
      {
        organizationId,
        diseaseId: cholera.id,
        countyId: nairobi.id,
        subCountyId: westlands?.id ?? null,
        caseTrackingId: `SYN-CHO-NBI-003`,
        facilityName: 'Westlands Health Centre',
        ageYears: 34,
        sex: Sex.FEMALE,
        isPregnant: true,
        symptomOnsetDate: '2026-10-25',
        facilityPresentationDate: '2026-10-26',
        reportingDate: '2026-10-26',
        classification: CaseClassification.SUSPECTED,
        outcome: CaseOutcome.ACTIVE_UNDER_TREATMENT,
        specimenCollected: true,
        specimenCollectionDate: '2026-10-26',
        labTestType: 'Stool Culture',
        labResultDate: null,
        labConfirmed: false,
        ingestionSource: IngestionSource.PORTAL_WEB,
        createdByUserId: actorUserId,
        notes: 'Pregnant female, 2nd trimester. Rapid diagnostic test positive; awaiting confirmatory culture.',
      },

      // Garissa Cholera Cases
      {
        organizationId,
        diseaseId: cholera.id,
        countyId: garissa.id,
        subCountyId: garissaTown?.id ?? null,
        caseTrackingId: `SYN-CHO-GAR-001`,
        facilityName: 'Garissa General Hospital',
        ageYears: 42,
        sex: Sex.MALE,
        isPregnant: false,
        symptomOnsetDate: '2026-10-18',
        facilityPresentationDate: '2026-10-19',
        reportingDate: '2026-10-19',
        classification: CaseClassification.CONFIRMED,
        outcome: CaseOutcome.DECEASED,
        specimenCollected: true,
        specimenCollectionDate: '2026-10-19',
        labTestType: 'Stool Culture',
        labResultDate: '2026-10-20',
        labConfirmed: true,
        ingestionSource: IngestionSource.PORTAL_WEB,
        createdByUserId: actorUserId,
        notes: 'Late presentation with hypovolemic shock.',
      },

      // Busia Mpox Cluster
      {
        organizationId,
        diseaseId: mpox.id,
        countyId: busia.id,
        subCountyId: matayos?.id ?? null,
        caseTrackingId: `SYN-MPX-BSA-001`,
        facilityName: 'Busia County Referral Hospital',
        ageYears: 25,
        sex: Sex.MALE,
        isPregnant: false,
        symptomOnsetDate: '2026-10-15',
        facilityPresentationDate: '2026-10-18',
        reportingDate: '2026-10-18',
        classification: CaseClassification.CONFIRMED,
        outcome: CaseOutcome.RECOVERED,
        specimenCollected: true,
        specimenCollectionDate: '2026-10-18',
        labTestType: 'Lesion Swab RT-PCR',
        labResultDate: '2026-10-20',
        labConfirmed: true,
        ingestionSource: IngestionSource.PORTAL_WEB,
        createdByUserId: actorUserId,
        notes: 'Long-distance truck driver presenting with vesicular lesions and fever.',
      },
      {
        organizationId,
        diseaseId: mpox.id,
        countyId: busia.id,
        subCountyId: matayos?.id ?? null,
        caseTrackingId: `SYN-MPX-BSA-002`,
        facilityName: 'Busia County Referral Hospital',
        ageYears: 21,
        sex: Sex.FEMALE,
        isPregnant: false,
        symptomOnsetDate: '2026-10-24',
        facilityPresentationDate: '2026-10-25',
        reportingDate: '2026-10-25',
        classification: CaseClassification.PROBABLE,
        outcome: CaseOutcome.ACTIVE_UNDER_TREATMENT,
        specimenCollected: true,
        specimenCollectionDate: '2026-10-25',
        labTestType: 'Lesion Swab RT-PCR',
        labResultDate: null,
        labConfirmed: false,
        ingestionSource: IngestionSource.PORTAL_WEB,
        createdByUserId: actorUserId,
        notes: 'Epidemiologically linked to SYN-MPX-BSA-001. Awaiting PCR results.',
      },
    ];

    let savedCases = 0;
    for (const c of syntheticCases) {
      const exists = await this.caseRecordRepository.findOne({
        where: { organizationId, caseTrackingId: c.caseTrackingId! },
      });
      if (!exists) {
        await this.caseRecordRepository.save(this.caseRecordRepository.create(c));
        savedCases++;
      }
    }

    // 2. Synthetic IDSR Surveillance Reports
    const syntheticReports: Partial<SurveillanceReport>[] = [
      {
        organizationId,
        diseaseId: cholera.id,
        countyId: nairobi.id,
        subCountyId: kibra?.id ?? null,
        periodType: PeriodType.WEEKLY,
        periodYear: 2026,
        periodUnit: 42,
        suspectedCases: 24,
        confirmedCases: 9,
        deaths: 1,
        hospitalizedCases: 14,
        status: SurveillanceReportStatus.VERIFIED,
        submittedByUserId: actorUserId,
        reviewedByUserId: actorUserId,
        reviewedAt: new Date(),
      },
      {
        organizationId,
        diseaseId: cholera.id,
        countyId: garissa.id,
        subCountyId: garissaTown?.id ?? null,
        periodType: PeriodType.WEEKLY,
        periodYear: 2026,
        periodUnit: 42,
        suspectedCases: 15,
        confirmedCases: 4,
        deaths: 2,
        hospitalizedCases: 10,
        status: SurveillanceReportStatus.SUBMITTED,
        submittedByUserId: actorUserId,
      },
      {
        organizationId,
        diseaseId: mpox.id,
        countyId: busia.id,
        subCountyId: matayos?.id ?? null,
        periodType: PeriodType.WEEKLY,
        periodYear: 2026,
        periodUnit: 42,
        suspectedCases: 3,
        confirmedCases: 1,
        deaths: 0,
        hospitalizedCases: 2,
        status: SurveillanceReportStatus.VERIFIED,
        submittedByUserId: actorUserId,
        reviewedByUserId: actorUserId,
        reviewedAt: new Date(),
      },
      {
        organizationId,
        diseaseId: malaria.id,
        countyId: busia.id,
        subCountyId: matayos?.id ?? null,
        periodType: PeriodType.WEEKLY,
        periodYear: 2026,
        periodUnit: 42,
        suspectedCases: 142,
        confirmedCases: 89,
        deaths: 0,
        hospitalizedCases: 12,
        status: SurveillanceReportStatus.VERIFIED,
        submittedByUserId: actorUserId,
        reviewedByUserId: actorUserId,
        reviewedAt: new Date(),
      },
    ];

    let savedReports = 0;
    for (const r of syntheticReports) {
      const exists = await this.reportRepository.findOne({
        where: {
          organizationId,
          diseaseId: r.diseaseId!,
          countyId: r.countyId!,
          periodType: r.periodType!,
          periodYear: r.periodYear!,
          periodUnit: r.periodUnit!,
        },
      });
      if (!exists) {
        await this.reportRepository.save(this.reportRepository.create(r));
        savedReports++;
      }
    }

    this.logger.log(`Seeded ${savedCases} cases and ${savedReports} reports.`);
    return { casesCount: savedCases, reportsCount: savedReports };
  }
}
