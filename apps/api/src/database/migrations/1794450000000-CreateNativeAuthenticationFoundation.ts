import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNativeAuthenticationFoundation1794450000000
  implements MigrationInterface
{
  name = 'CreateNativeAuthenticationFoundation1794450000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "email" character varying(320) NOT NULL,
        "password_hash" character varying(255),
        "full_name" character varying(150) NOT NULL,
        "status" character varying(20) NOT NULL DEFAULT 'PENDING',
        "email_verified_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_users" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_users_status"
          CHECK ("status" IN ('PENDING', 'ACTIVE', 'DISABLED'))
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_users_email" ON "users" ("email")
    `);
    // Enforce case-insensitive email uniqueness at database level.
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_users_email_normalized"
      ON "users" (LOWER("email"))
    `);

    await queryRunner.query(`
      CREATE TABLE "sessions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "token_hash" character varying(64) NOT NULL,
        "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "last_used_at" TIMESTAMP WITH TIME ZONE,
        "revoked_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_sessions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_sessions_user"
          FOREIGN KEY ("user_id") REFERENCES "users"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_sessions_token_hash" ON "sessions" ("token_hash")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_sessions_user_id" ON "sessions" ("user_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_sessions_expires_at" ON "sessions" ("expires_at")
    `);

    await queryRunner.query(`
      CREATE TABLE "invitations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "email" character varying(320) NOT NULL,
        "organization_id" uuid NOT NULL,
        "role_id" uuid NOT NULL,
        "invited_by_user_id" uuid NOT NULL,
        "token_hash" character varying(64) NOT NULL,
        "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "accepted_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_invitations" PRIMARY KEY ("id"),
        CONSTRAINT "FK_invitations_organization"
          FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
          ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_invitations_role"
          FOREIGN KEY ("role_id") REFERENCES "roles"("id")
          ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_invitations_invited_by_user"
          FOREIGN KEY ("invited_by_user_id") REFERENCES "users"("id")
          ON DELETE RESTRICT ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_invitations_token_hash" ON "invitations" ("token_hash")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_invitations_email_organization"
      ON "invitations" ("email", "organization_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_invitations_expires_at" ON "invitations" ("expires_at")
    `);
    // Enforce the same role-ownership rule used by membership assignments.
    await queryRunner.query(`
      CREATE FUNCTION epiqora_enforce_invitation_role_organization()
      RETURNS TRIGGER AS $$
      DECLARE
        role_org_id UUID;
        role_is_system BOOLEAN;
      BEGIN
        SELECT "organization_id", "is_system_role"
        INTO role_org_id, role_is_system
        FROM "roles"
        WHERE "id" = NEW.role_id
        FOR KEY SHARE;

        IF NOT FOUND THEN
          RAISE EXCEPTION 'Invitation role does not exist';
        END IF;

        IF role_is_system = FALSE
           AND role_org_id IS DISTINCT FROM NEW.organization_id
        THEN
          RAISE EXCEPTION
            'Custom roles can only be invited within their own organization';
        END IF;

        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);

    await queryRunner.query(`
      CREATE TRIGGER "TRG_invitations_organization_role"
      BEFORE INSERT OR UPDATE OF "role_id", "organization_id"
      ON "invitations"
      FOR EACH ROW
      EXECUTE FUNCTION epiqora_enforce_invitation_role_organization()
    `);

    await queryRunner.query(`
      CREATE TABLE "password_setup_tokens" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "token_hash" character varying(64) NOT NULL,
        "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "consumed_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_password_setup_tokens" PRIMARY KEY ("id"),
        CONSTRAINT "FK_password_setup_tokens_user"
          FOREIGN KEY ("user_id") REFERENCES "users"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_password_setup_tokens_token_hash"
      ON "password_setup_tokens" ("token_hash")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_password_setup_tokens_user_id"
      ON "password_setup_tokens" ("user_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_password_setup_tokens_expires_at"
      ON "password_setup_tokens" ("expires_at")
    `);

    // Nullable during transition: existing Keycloak memberships remain valid.
    await queryRunner.query(`
      ALTER TABLE "organization_memberships"
      ADD COLUMN "user_id" uuid
    `);
    await queryRunner.query(`
      ALTER TABLE "organization_memberships"
      ALTER COLUMN "keycloak_user_id" DROP NOT NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "organization_memberships"
      ADD CONSTRAINT "CHK_organization_memberships_identity"
      CHECK (
        "keycloak_user_id" IS NOT NULL
        OR "user_id" IS NOT NULL
      )
    `);
    await queryRunner.query(`
      ALTER TABLE "organization_memberships"
      ADD CONSTRAINT "FK_organization_memberships_user"
      FOREIGN KEY ("user_id") REFERENCES "users"("id")
      ON DELETE RESTRICT ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_org_memberships_org_user_id"
      ON "organization_memberships" ("organization_id", "user_id")
      WHERE "user_id" IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
        // Refuse rollback if it would delete native-auth data or user mappings.
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM "users")
           OR EXISTS (SELECT 1 FROM "sessions")
           OR EXISTS (SELECT 1 FROM "invitations")
           OR EXISTS (SELECT 1 FROM "password_setup_tokens")
           OR EXISTS (
             SELECT 1
             FROM "organization_memberships"
             WHERE "user_id" IS NOT NULL
           )
        THEN
          RAISE EXCEPTION
            'Rollback refused: native authentication data or membership mappings exist';
        END IF;
      END;
      $$
    `);
// Remove only schema introduced by this migration. No pre-existing
    // membership, role-assignment, or audit data is deleted.
    await queryRunner.query(`
      DROP INDEX IF EXISTS "UQ_org_memberships_org_user_id"
    `);
    await queryRunner.query(`
      ALTER TABLE "organization_memberships"
      DROP CONSTRAINT IF EXISTS "FK_organization_memberships_user"
    `);
    await queryRunner.query(`
      ALTER TABLE "organization_memberships"
      DROP CONSTRAINT IF EXISTS "CHK_organization_memberships_identity"
    `);
    await queryRunner.query(`
      ALTER TABLE "organization_memberships"
      DROP COLUMN IF EXISTS "user_id"
    `);
    await queryRunner.query(`
      ALTER TABLE "organization_memberships"
      ALTER COLUMN "keycloak_user_id" SET NOT NULL
    `);

    await queryRunner.query(`DROP TABLE IF EXISTS "password_setup_tokens"`);
    await queryRunner.query(`
      DROP TRIGGER IF EXISTS "TRG_invitations_organization_role" ON "invitations"
    `);
    await queryRunner.query(`
      DROP FUNCTION IF EXISTS epiqora_enforce_invitation_role_organization()
    `);

    await queryRunner.query(`DROP TABLE IF EXISTS "invitations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sessions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);
  }
}
