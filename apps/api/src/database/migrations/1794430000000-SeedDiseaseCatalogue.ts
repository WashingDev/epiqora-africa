import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedDiseaseCatalogue1794430000000 implements MigrationInterface {
  name = 'SeedDiseaseCatalogue1794430000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ---------------------------------------------------------
    // 1. CLASSIFICATIONS
    // ---------------------------------------------------------
    await queryRunner.query(`
      INSERT INTO "disease_classifications" ("code", "name", "description", "is_active")
      VALUES
        ('VIRAL_HEMORRHAGIC_FEVER', 'Viral Hemorrhagic Fevers', 'Severe, acute systemic viral infections often accompanied by hemorrhage and high fatality rates.', TRUE),
        ('ENTERIC_WATERBORNE', 'Enteric and Waterborne Diseases', 'Acute diarrheal and gastrointestinal illnesses transmitted through contaminated water or food.', TRUE),
        ('RESPIRATORY', 'Acute Respiratory Infections', 'Pathogens of epidemic or pandemic potential transmitted through respiratory droplets or airborne aerosols.', TRUE),
        ('VECTOR_BORNE', 'Vector-Borne Diseases', 'Infections transmitted to humans through the bites of infected arthropods such as mosquitoes or ticks.', TRUE),
        ('ZOONOTIC', 'Zoonotic Pathogens', 'Diseases transmissible under natural conditions between vertebrate animals and humans.', TRUE),
        ('VACCINE_PREVENTABLE', 'Vaccine-Preventable Diseases', 'Infectious illnesses targeted for control, elimination, or eradication via routine national immunization programs.', TRUE)
      ON CONFLICT ("code") DO NOTHING;
    `);

    // ---------------------------------------------------------
    // 2. DISEASES
    // ---------------------------------------------------------
    await queryRunner.query(`
      WITH classification_lookup AS (
        SELECT "id", "code" FROM "disease_classifications"
      ),
      disease_data(
        class_code, code, name, icd10, icd11, who_priority, mandatory, transmission, inc_min, inc_max
      ) AS (
        VALUES
          -- Enteric
          ('ENTERIC_WATERBORNE', 'CHOLERA', 'Cholera', 'A00', '1A00', TRUE, TRUE, 'Waterborne / Fecal-oral', 1, 5),

          -- Zoonotic / Poxvirus
          ('ZOONOTIC', 'MPOX', 'Mpox', 'B04', '1E71', TRUE, TRUE, 'Direct contact / Droplets / Zoonotic', 5, 21),

          -- Viral Hemorrhagic Fevers
          ('VIRAL_HEMORRHAGIC_FEVER', 'MARBURG', 'Marburg Virus Disease', 'A98.3', '1D41', TRUE, TRUE, 'Direct contact / Body fluids', 2, 21),
          ('VIRAL_HEMORRHAGIC_FEVER', 'EBOLA', 'Ebola Virus Disease', 'A98.4', '1D40', TRUE, TRUE, 'Direct contact / Body fluids', 2, 21),
          ('VIRAL_HEMORRHAGIC_FEVER', 'RIFT_VALLEY_FEVER', 'Rift Valley Fever', 'A92.4', '1D43', TRUE, TRUE, 'Mosquito bite / Animal tissue contact', 2, 6),

          -- Vector-Borne
          ('VECTOR_BORNE', 'DENGUE', 'Dengue Fever', 'A90', '1D20', FALSE, TRUE, 'Aedes mosquito vector', 3, 14),
          ('VECTOR_BORNE', 'YELLOW_FEVER', 'Yellow Fever', 'A95', '1D23', TRUE, TRUE, 'Aedes / Haemagogus mosquito vector', 3, 6),
          ('VECTOR_BORNE', 'MALARIA', 'Malaria', 'B50-B54', '1F40', FALSE, TRUE, 'Anopheles mosquito vector', 7, 30),

          -- Vaccine-Preventable
          ('VACCINE_PREVENTABLE', 'MEASLES', 'Measles', 'B05', '1F03', TRUE, TRUE, 'Airborne droplet', 7, 18),

          -- Zoonotic
          ('ZOONOTIC', 'ANTHRAX', 'Anthrax', 'A22', '1B90', TRUE, TRUE, 'Spore exposure / Cutaneous / Ingestion', 1, 7),

          -- Respiratory
          ('RESPIRATORY', 'COVID_19', 'COVID-19', 'U07.1', 'RA01', FALSE, TRUE, 'Respiratory droplets / Aerosols', 2, 14)
      )
      INSERT INTO "diseases" (
        "classification_id",
        "code",
        "name",
        "icd10_code",
        "icd11_code",
        "who_priority",
        "mandatory_reporting",
        "transmission_route",
        "incubation_days_min",
        "incubation_days_max",
        "is_active"
      )
      SELECT
        c."id",
        d.code,
        d.name,
        d.icd10,
        d.icd11,
        d.who_priority,
        d.mandatory,
        d.transmission,
        d.inc_min,
        d.inc_max,
        TRUE
      FROM disease_data d
      INNER JOIN classification_lookup c ON c."code" = d.class_code
      ON CONFLICT ("code") DO NOTHING;
    `);
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // Non-destructive rollback for reference catalogue
  }
}
