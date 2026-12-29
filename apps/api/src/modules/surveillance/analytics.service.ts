import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

type RawRow = Record<string, string | number | null>;

function countValue(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly dataSource: DataSource) {}

  async getOrganizationAnalytics(organizationId: string) {
    const [
      summaryRows,
      qualityRows,
      diseaseRows,
      countyRows,
      monthlyRows,
    ] = await Promise.all([
      this.dataSource.query<RawRow[]>(
        `
          SELECT
            COUNT(*)::int AS total_verified_cases,
            COUNT(*) FILTER (WHERE classification = 'SUSPECTED')::int AS suspected,
            COUNT(*) FILTER (WHERE classification = 'PROBABLE')::int AS probable,
            COUNT(*) FILTER (WHERE classification = 'CONFIRMED')::int AS confirmed,
            COUNT(*) FILTER (WHERE classification = 'DISCARDED')::int AS discarded,
            COUNT(*) FILTER (WHERE outcome = 'ACTIVE_UNDER_TREATMENT')::int AS active_under_treatment,
            COUNT(*) FILTER (WHERE outcome = 'RECOVERED')::int AS recovered,
            COUNT(*) FILTER (WHERE outcome = 'DECEASED')::int AS deaths,
            COUNT(*) FILTER (WHERE outcome = 'REFERRED')::int AS referred,
            COUNT(*) FILTER (WHERE outcome = 'UNKNOWN')::int AS unknown,
            COUNT(*) FILTER (WHERE lab_confirmed = TRUE)::int AS lab_confirmed_cases
          FROM case_records
          WHERE organization_id = $1
            AND review_status = 'VERIFIED'
        `,
        [organizationId],
      ),

      this.dataSource.query<RawRow[]>(
        `
          SELECT
            COUNT(*) FILTER (WHERE review_status = 'PENDING')::int AS pending,
            COUNT(*) FILTER (WHERE review_status = 'VERIFIED')::int AS verified,
            COUNT(*) FILTER (WHERE review_status = 'REJECTED')::int AS rejected
          FROM case_records
          WHERE organization_id = $1
        `,
        [organizationId],
      ),

      this.dataSource.query<RawRow[]>(
        `
          SELECT
            d.id AS disease_id,
            d.code AS disease_code,
            d.name AS disease_name,
            COUNT(c.id)::int AS total_cases
          FROM case_records c
          INNER JOIN diseases d ON d.id = c.disease_id
          WHERE c.organization_id = $1
            AND c.review_status = 'VERIFIED'
          GROUP BY d.id, d.code, d.name
          ORDER BY total_cases DESC, d.name ASC
        `,
        [organizationId],
      ),

      this.dataSource.query<RawRow[]>(
        `
          SELECT
            county.id AS county_id,
            county.code AS county_code,
            county.name AS county_name,
            COUNT(c.id)::int AS total_cases
          FROM case_records c
          INNER JOIN counties county ON county.id = c.county_id
          WHERE c.organization_id = $1
            AND c.review_status = 'VERIFIED'
          GROUP BY county.id, county.code, county.name
          ORDER BY total_cases DESC, county.name ASC
        `,
        [organizationId],
      ),

      this.dataSource.query<RawRow[]>(
        `
          WITH months AS (
            SELECT generate_series(
              date_trunc('month', CURRENT_DATE) - INTERVAL '11 months',
              date_trunc('month', CURRENT_DATE),
              INTERVAL '1 month'
            )::date AS month_start
          ),
          monthly_cases AS (
            SELECT
              date_trunc('month', reporting_date)::date AS month_start,
              COUNT(*)::int AS total_cases
            FROM case_records
            WHERE organization_id = $1
              AND review_status = 'VERIFIED'
              AND reporting_date >= (
                date_trunc('month', CURRENT_DATE) - INTERVAL '11 months'
              )::date
              AND reporting_date < (
                date_trunc('month', CURRENT_DATE) + INTERVAL '1 month'
              )::date
            GROUP BY date_trunc('month', reporting_date)::date
          )
          SELECT
            to_char(months.month_start, 'YYYY-MM') AS month,
            COALESCE(monthly_cases.total_cases, 0)::int AS total_cases
          FROM months
          LEFT JOIN monthly_cases ON monthly_cases.month_start = months.month_start
          ORDER BY months.month_start ASC
        `,
        [organizationId],
      ),
    ]);

    const summary = summaryRows[0] ?? {};
    const quality = qualityRows[0] ?? {};

    return {
      generatedAt: new Date().toISOString(),
      summary: {
        totalVerifiedCases: countValue(summary.total_verified_cases),
        labConfirmedCases: countValue(summary.lab_confirmed_cases),
      },
      classification: {
        suspected: countValue(summary.suspected),
        probable: countValue(summary.probable),
        confirmed: countValue(summary.confirmed),
        discarded: countValue(summary.discarded),
      },
      outcomes: {
        activeUnderTreatment: countValue(summary.active_under_treatment),
        recovered: countValue(summary.recovered),
        deaths: countValue(summary.deaths),
        referred: countValue(summary.referred),
        unknown: countValue(summary.unknown),
      },
      dataQuality: {
        pending: countValue(quality.pending),
        verified: countValue(quality.verified),
        rejected: countValue(quality.rejected),
      },
      byDisease: diseaseRows.map((row) => ({
        diseaseId: String(row.disease_id),
        diseaseCode: String(row.disease_code),
        diseaseName: String(row.disease_name),
        totalCases: countValue(row.total_cases),
      })),
      byCounty: countyRows.map((row) => ({
        countyId: String(row.county_id),
        countyCode: String(row.county_code),
        countyName: String(row.county_name),
        totalCases: countValue(row.total_cases),
      })),
      monthlyTrend: monthlyRows.map((row) => ({
        month: String(row.month),
        totalCases: countValue(row.total_cases),
      })),
    };
  }
}