import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDiseaseCatalogue1794420000000 implements MigrationInterface {
  name = 'CreateDiseaseCatalogue1794420000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "disease_classifications" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "code" character varying(50) NOT NULL,
        "name" character varying(100) NOT NULL,
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),

        CONSTRAINT "PK_disease_classifications" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_disease_classifications_code" UNIQUE ("code")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "diseases" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "classification_id" uuid NOT NULL,
        "code" character varying(50) NOT NULL,
        "name" character varying(150) NOT NULL,
        "icd10_code" character varying(20),
        "icd11_code" character varying(20),
        "who_priority" boolean NOT NULL DEFAULT false,
        "mandatory_reporting" boolean NOT NULL DEFAULT true,
        "transmission_route" character varying(100),
        "incubation_days_min" integer,
        "incubation_days_max" integer,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),

        CONSTRAINT "PK_diseases" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_diseases_code" UNIQUE ("code"),
        CONSTRAINT "FK_diseases_classification"
          FOREIGN KEY ("classification_id")
          REFERENCES "disease_classifications"("id")
          ON DELETE RESTRICT
          ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_diseases_classification_id"
      ON "diseases" ("classification_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "diseases"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "disease_classifications"`);
  }
}
