import { MigrationInterface, QueryRunner } from 'typeorm';

export class AssignDataQualityReviewToPublicHealthAnalyst1798042800000
  implements MigrationInterface
{
  name = 'AssignDataQualityReviewToPublicHealthAnalyst1798042800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM "roles"
          WHERE "code" = 'SURVEILLANCE_OFFICER'
            AND "organization_id" IS NULL
            AND "is_system_role" = TRUE
        ) THEN
          RAISE EXCEPTION 'SURVEILLANCE_OFFICER system role not found';
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM "roles"
          WHERE "code" = 'PUBLIC_HEALTH_ANALYST'
            AND "organization_id" IS NULL
            AND "is_system_role" = TRUE
        ) THEN
          RAISE EXCEPTION 'PUBLIC_HEALTH_ANALYST system role not found';
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM "permissions"
          WHERE "code" = 'data_quality.review'
        ) THEN
          RAISE EXCEPTION 'data_quality.review permission not found';
        END IF;
      END;
      $$;
    `);

    await queryRunner.query(`
      DELETE FROM "role_permissions" rp
      USING "roles" r, "permissions" p
      WHERE rp."role_id" = r."id"
        AND rp."permission_id" = p."id"
        AND r."code" = 'SURVEILLANCE_OFFICER'
        AND r."organization_id" IS NULL
        AND r."is_system_role" = TRUE
        AND p."code" = 'data_quality.review'
    `);

    await queryRunner.query(`
      INSERT INTO "role_permissions" ("role_id", "permission_id")
      SELECT r."id", p."id"
      FROM "roles" r
      CROSS JOIN "permissions" p
      WHERE r."code" = 'PUBLIC_HEALTH_ANALYST'
        AND r."organization_id" IS NULL
        AND r."is_system_role" = TRUE
        AND p."code" = 'data_quality.review'
        AND p."is_active" = TRUE
      ON CONFLICT ("role_id", "permission_id") DO NOTHING
    `);

    await queryRunner.query(`
      UPDATE "roles"
      SET "description" =
        'Submits authorized public health surveillance observations and reports.'
      WHERE "code" = 'SURVEILLANCE_OFFICER'
        AND "organization_id" IS NULL
        AND "is_system_role" = TRUE
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM "role_permissions" rp
      USING "roles" r, "permissions" p
      WHERE rp."role_id" = r."id"
        AND rp."permission_id" = p."id"
        AND r."code" = 'PUBLIC_HEALTH_ANALYST'
        AND r."organization_id" IS NULL
        AND r."is_system_role" = TRUE
        AND p."code" = 'data_quality.review'
    `);

    await queryRunner.query(`
      INSERT INTO "role_permissions" ("role_id", "permission_id")
      SELECT r."id", p."id"
      FROM "roles" r
      CROSS JOIN "permissions" p
      WHERE r."code" = 'SURVEILLANCE_OFFICER'
        AND r."organization_id" IS NULL
        AND r."is_system_role" = TRUE
        AND p."code" = 'data_quality.review'
        AND p."is_active" = TRUE
      ON CONFLICT ("role_id", "permission_id") DO NOTHING
    `);

    await queryRunner.query(`
      UPDATE "roles"
      SET "description" =
        'Submits and reviews authorized public health surveillance information.'
      WHERE "code" = 'SURVEILLANCE_OFFICER'
        AND "organization_id" IS NULL
        AND "is_system_role" = TRUE
    `);
  }
}
