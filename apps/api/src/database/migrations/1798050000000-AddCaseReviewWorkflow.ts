import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCaseReviewWorkflow1798050000000
  implements MigrationInterface
{
  name = 'AddCaseReviewWorkflow1798050000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "case_review_status_enum"
      AS ENUM ('PENDING', 'VERIFIED', 'REJECTED')
    `);

    await queryRunner.query(`
      ALTER TABLE "case_records"
        ADD COLUMN "review_status" "case_review_status_enum"
          NOT NULL DEFAULT 'PENDING',
        ADD COLUMN "reviewed_by_user_id" character varying(255),
        ADD COLUMN "reviewed_by_membership_id" uuid,
        ADD COLUMN "reviewed_at" TIMESTAMP WITH TIME ZONE,
        ADD COLUMN "review_notes" text,
        ADD COLUMN "rejection_reason" text
    `);

    await queryRunner.query(`
      ALTER TABLE "case_records"
      ADD CONSTRAINT "FK_case_records_reviewed_by_membership"
      FOREIGN KEY ("reviewed_by_membership_id", "organization_id")
      REFERENCES "organization_memberships" ("id", "organization_id")
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_case_records_reviewed_by_membership"
      ON "case_records" ("reviewed_by_membership_id", "organization_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_case_records_reviewed_by_membership"
    `);

    await queryRunner.query(`
      ALTER TABLE "case_records"
      DROP CONSTRAINT IF EXISTS "FK_case_records_reviewed_by_membership"
    `);

    await queryRunner.query(`
      ALTER TABLE "case_records"
        DROP COLUMN IF EXISTS "rejection_reason",
        DROP COLUMN IF EXISTS "review_notes",
        DROP COLUMN IF EXISTS "reviewed_at",
        DROP COLUMN IF EXISTS "reviewed_by_membership_id",
        DROP COLUMN IF EXISTS "reviewed_by_user_id",
        DROP COLUMN IF EXISTS "review_status"
    `);

    await queryRunner.query(`
      DROP TYPE IF EXISTS "case_review_status_enum"
    `);
  }
}
