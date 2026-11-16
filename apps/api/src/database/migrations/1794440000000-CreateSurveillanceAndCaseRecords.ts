import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSurveillanceAndCaseRecords1794440000000
  implements MigrationInterface
{
  name = 'CreateSurveillanceAndCaseRecords1794440000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ---------------------------------------------------------
    // 1. SURVEILLANCE ENUMS
    // ---------------------------------------------------------
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "case_classification_enum" AS ENUM ('SUSPECTED', 'PROBABLE', 'CONFIRMED', 'DISCARDED');
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "case_outcome_enum" AS ENUM ('ACTIVE_UNDER_TREATMENT', 'RECOVERED', 'DECEASED', 'REFERRED', 'UNKNOWN');
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "sex_enum" AS ENUM ('MALE', 'FEMALE', 'OTHER', 'UNKNOWN');
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "report_period_type_enum" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY');
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "surveillance_report_status_enum" AS ENUM ('DRAFT', 'SUBMITTED', 'VERIFIED', 'REJECTED');
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END $$;
    `);

    // ---------------------------------------------------------
    // 2. CASE RECORDS (LINELISTS)
    // ---------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "case_records" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "organization_id" uuid NOT NULL,
        "disease_id" uuid NOT NULL,
        "county_id" uuid NOT NULL,
        "sub_county_id" uuid,
        "case_tracking_id" character varying(64) NOT NULL,
        "facility_name" character varying(200),
        "age_years" integer,
        "age_months" integer,
        "sex" "sex_enum" NOT NULL DEFAULT 'UNKNOWN',
        "is_pregnant" boolean,
        "symptom_onset_date" date NOT NULL,
        "facility_presentation_date" date,
        "reporting_date" date NOT NULL,
        "classification" "case_classification_enum" NOT NULL DEFAULT 'SUSPECTED',
        "outcome" "case_outcome_enum" NOT NULL DEFAULT 'UNKNOWN',
        "specimen_collected" boolean NOT NULL DEFAULT false,
        "specimen_collection_date" date,
        "lab_test_type" character varying(100),
        "lab_result_date" date,
        "lab_confirmed" boolean NOT NULL DEFAULT false,
        "ingestion_source" character varying(50) NOT NULL DEFAULT 'PORTAL_WEB',
        "created_by_user_id" character varying(255) NOT NULL,
        "created_by_membership_id" uuid,
        "notes" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),

        CONSTRAINT "PK_case_records" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_case_records_org_tracking_id"
          UNIQUE ("organization_id", "case_tracking_id"),

        CONSTRAINT "CHK_case_onset_before_reporting"
          CHECK ("symptom_onset_date" <= "reporting_date"),

        CONSTRAINT "CHK_case_valid_age_years"
          CHECK ("age_years" IS NULL OR ("age_years" >= 0 AND "age_years" <= 130)),

        CONSTRAINT "CHK_case_valid_age_months"
          CHECK ("age_months" IS NULL OR ("age_months" >= 0 AND "age_months" <= 11)),

        CONSTRAINT "FK_case_records_organization"
          FOREIGN KEY ("organization_id")
          REFERENCES "organizations"("id")
          ON DELETE RESTRICT
          ON UPDATE NO ACTION,

        CONSTRAINT "FK_case_records_disease"
          FOREIGN KEY ("disease_id")
          REFERENCES "diseases"("id")
          ON DELETE RESTRICT
          ON UPDATE NO ACTION,

        CONSTRAINT "FK_case_records_county"
          FOREIGN KEY ("county_id")
          REFERENCES "counties"("id")
          ON DELETE RESTRICT
          ON UPDATE NO ACTION,

        CONSTRAINT "FK_case_records_sub_county"
          FOREIGN KEY ("sub_county_id")
          REFERENCES "sub_counties"("id")
          ON DELETE RESTRICT
          ON UPDATE NO ACTION,

        CONSTRAINT "FK_case_records_membership"
          FOREIGN KEY ("created_by_membership_id")
          REFERENCES "organization_memberships"("id")
          ON DELETE RESTRICT
          ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_case_records_org_reporting_date"
      ON "case_records" ("organization_id", "reporting_date")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_case_records_org_disease"
      ON "case_records" ("organization_id", "disease_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_case_records_org_county"
      ON "case_records" ("organization_id", "county_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_case_records_classification"
      ON "case_records" ("classification")
    `);

    // ---------------------------------------------------------
    // 3. SURVEILLANCE REPORTS (IDSR PERIODIC AGGREGATES)
    // ---------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "surveillance_reports" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "organization_id" uuid NOT NULL,
        "disease_id" uuid NOT NULL,
        "county_id" uuid NOT NULL,
        "sub_county_id" uuid,
        "facility_name" character varying(200),
        "period_type" "report_period_type_enum" NOT NULL DEFAULT 'WEEKLY',
        "period_year" integer NOT NULL,
        "period_unit" integer NOT NULL,
        "suspected_cases" integer NOT NULL DEFAULT 0,
        "confirmed_cases" integer NOT NULL DEFAULT 0,
        "deaths" integer NOT NULL DEFAULT 0,
        "hospitalized_cases" integer NOT NULL DEFAULT 0,
        "status" "surveillance_report_status_enum" NOT NULL DEFAULT 'DRAFT',
        "submitted_by_user_id" character varying(255),
        "submitted_by_membership_id" uuid,
        "reviewed_by_user_id" character varying(255),
        "reviewed_at" TIMESTAMP WITH TIME ZONE,
        "rejection_reason" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),

        CONSTRAINT "PK_surveillance_reports" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_surveillance_reports_period"
          UNIQUE ("organization_id", "disease_id", "county_id", "period_type", "period_year", "period_unit"),

        CONSTRAINT "CHK_report_suspected_cases_positive"
          CHECK ("suspected_cases" >= 0),

        CONSTRAINT "CHK_report_confirmed_cases_positive"
          CHECK ("confirmed_cases" >= 0),

        CONSTRAINT "CHK_report_deaths_positive"
          CHECK ("deaths" >= 0),

        CONSTRAINT "CHK_report_hospitalized_cases_positive"
          CHECK ("hospitalized_cases" >= 0),

        CONSTRAINT "FK_surveillance_reports_organization"
          FOREIGN KEY ("organization_id")
          REFERENCES "organizations"("id")
          ON DELETE RESTRICT
          ON UPDATE NO ACTION,

        CONSTRAINT "FK_surveillance_reports_disease"
          FOREIGN KEY ("disease_id")
          REFERENCES "diseases"("id")
          ON DELETE RESTRICT
          ON UPDATE NO ACTION,

        CONSTRAINT "FK_surveillance_reports_county"
          FOREIGN KEY ("county_id")
          REFERENCES "counties"("id")
          ON DELETE RESTRICT
          ON UPDATE NO ACTION,

        CONSTRAINT "FK_surveillance_reports_sub_county"
          FOREIGN KEY ("sub_county_id")
          REFERENCES "sub_counties"("id")
          ON DELETE RESTRICT
          ON UPDATE NO ACTION,

        CONSTRAINT "FK_surveillance_reports_membership"
          FOREIGN KEY ("submitted_by_membership_id")
          REFERENCES "organization_memberships"("id")
          ON DELETE SET NULL
          ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_surveillance_reports_org_status"
      ON "surveillance_reports" ("organization_id", "status")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "surveillance_reports"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "case_records"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "surveillance_report_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "report_period_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "sex_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "case_outcome_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "case_classification_enum"`);
  }
}
