import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateKenyaGeography1794400000000 implements MigrationInterface {
  name = 'CreateKenyaGeography1794400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "counties" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "code" character varying(10) NOT NULL,
        "name" character varying(100) NOT NULL,
        "capital" character varying(100) NOT NULL,
        "latitude" numeric(9, 6) NOT NULL,
        "longitude" numeric(9, 6) NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),

        CONSTRAINT "PK_counties" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_counties_code" UNIQUE ("code"),
        CONSTRAINT "UQ_counties_name" UNIQUE ("name")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sub_counties" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "county_id" uuid NOT NULL,
        "code" character varying(50) NOT NULL,
        "name" character varying(100) NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),

        CONSTRAINT "PK_sub_counties" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_sub_counties_county_name" UNIQUE ("county_id", "name"),
        CONSTRAINT "FK_sub_counties_county"
          FOREIGN KEY ("county_id")
          REFERENCES "counties"("id")
          ON DELETE CASCADE
          ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_sub_counties_county_id"
      ON "sub_counties" ("county_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "sub_counties"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "counties"`);
  }
}
