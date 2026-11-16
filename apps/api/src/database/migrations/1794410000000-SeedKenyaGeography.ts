import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedKenyaGeography1794410000000 implements MigrationInterface {
  name = 'SeedKenyaGeography1794410000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ---------------------------------------------------------
    // 1. ALL 47 KENYA COUNTIES
    // ---------------------------------------------------------
    await queryRunner.query(`
      INSERT INTO "counties" ("code", "name", "capital", "latitude", "longitude")
      VALUES
        ('001', 'Mombasa', 'Mombasa', -4.0435, 39.6682),
        ('002', 'Kwale', 'Kwale', -4.1816, 39.4606),
        ('003', 'Kilifi', 'Kilifi', -3.6305, 39.8499),
        ('004', 'Tana River', 'Hola', -1.5000, 39.9000),
        ('005', 'Lamu', 'Lamu', -2.2717, 40.9020),
        ('006', 'Taita-Taveta', 'Mwatate', -3.3167, 38.3833),
        ('007', 'Garissa', 'Garissa', -0.4532, 39.6460),
        ('008', 'Wajir', 'Wajir', 1.7471, 40.0573),
        ('009', 'Mandera', 'Mandera', 3.9373, 41.8569),
        ('010', 'Marsabit', 'Marsabit', 2.3347, 37.9904),
        ('011', 'Isiolo', 'Isiolo', 0.3546, 37.5822),
        ('012', 'Meru', 'Meru', 0.0515, 37.6456),
        ('013', 'Tharaka-Nithi', 'Kathwana', -0.2974, 37.8638),
        ('014', 'Embu', 'Embu', -0.5344, 37.4586),
        ('015', 'Kitui', 'Kitui', -1.3683, 38.0106),
        ('016', 'Machakos', 'Machakos', -1.5177, 37.2634),
        ('017', 'Makueni', 'Wote', -1.7808, 37.6288),
        ('018', 'Nyandarua', 'Ol Kalou', -0.2743, 36.3792),
        ('019', 'Nyeri', 'Nyeri', -0.4201, 36.9476),
        ('020', 'Kirinyaga', 'Kerugoya', -0.4989, 37.2803),
        ('021', 'Murang''a', 'Murang''a', -0.7211, 37.1526),
        ('022', 'Kiambu', 'Kiambu', -1.1714, 36.8356),
        ('023', 'Turkana', 'Lodwar', 3.1191, 35.5973),
        ('024', 'West Pokot', 'Kapenguria', 1.2389, 35.1119),
        ('025', 'Samburu', 'Maralal', 1.0968, 36.6980),
        ('026', 'Trans Nzoia', 'Kitale', 1.0167, 35.0000),
        ('027', 'Uasin Gishu', 'Eldoret', 0.5143, 35.2698),
        ('028', 'Elgeyo-Marakwet', 'Iten', 0.6703, 35.5081),
        ('029', 'Nandi', 'Kapsabet', 0.2033, 35.1050),
        ('030', 'Baringo', 'Kabarnet', 0.5752, 35.7426),
        ('031', 'Laikipia', 'Rumuruti', 0.2721, 36.5386),
        ('032', 'Nakuru', 'Nakuru', -0.3031, 36.0800),
        ('033', 'Narok', 'Narok', -1.0833, 35.8667),
        ('034', 'Kajiado', 'Kajiado', -1.8524, 36.7768),
        ('035', 'Kericho', 'Kericho', -0.3689, 35.2863),
        ('036', 'Bomet', 'Bomet', -0.7813, 35.3416),
        ('037', 'Kakamega', 'Kakamega', 0.2827, 34.7519),
        ('038', 'Vihiga', 'Mbale', 0.0811, 34.7225),
        ('039', 'Bungoma', 'Bungoma', 0.5695, 34.5584),
        ('040', 'Busia', 'Busia', 0.4608, 34.1115),
        ('041', 'Siaya', 'Siaya', 0.0607, 34.2881),
        ('042', 'Kisumu', 'Kisumu', -0.0917, 34.7680),
        ('043', 'Homa Bay', 'Homa Bay', -0.5273, 34.4571),
        ('044', 'Migori', 'Migori', -1.0634, 34.4731),
        ('045', 'Kisii', 'Kisii', -0.6817, 34.7667),
        ('046', 'Nyamira', 'Nyamira', -0.5633, 34.9358),
        ('047', 'Nairobi', 'Nairobi', -1.2921, 36.8219)
      ON CONFLICT ("code") DO NOTHING
    `);

    // ---------------------------------------------------------
    // 2. CANONICAL SUB-COUNTIES FOR KEY EPIDEMIC SURVEILLANCE HUBS
    // ---------------------------------------------------------
    await queryRunner.query(`
      WITH county_lookup AS (
        SELECT "id", "code" FROM "counties"
      ),
      sub_county_data(county_code, sub_code, sub_name) AS (
        VALUES
          -- Nairobi (047)
          ('047', '047-WST', 'Westlands'),
          ('047', '047-DGN', 'Dagoretti North'),
          ('047', '047-DGS', 'Dagoretti South'),
          ('047', '047-LNG', 'Langata'),
          ('047', '047-KBR', 'Kibra'),
          ('047', '047-ROY', 'Roysambu'),
          ('047', '047-KSR', 'Kasarani'),
          ('047', '047-RUR', 'Ruaraka'),
          ('047', '047-EMS', 'Embakasi South'),
          ('047', '047-EMN', 'Embakasi North'),
          ('047', '047-EMC', 'Embakasi Central'),
          ('047', '047-EME', 'Embakasi East'),
          ('047', '047-EMW', 'Embakasi West'),
          ('047', '047-MKD', 'Makadara'),
          ('047', '047-KMK', 'Kamukunji'),
          ('047', '047-STR', 'Starehe'),
          ('047', '047-MTH', 'Mathare'),

          -- Mombasa (001)
          ('001', '001-CHG', 'Changamwe'),
          ('001', '001-JMV', 'Jomvu'),
          ('001', '001-KSN', 'Kisauni'),
          ('001', '001-NYL', 'Nyali'),
          ('001', '001-LKN', 'Likoni'),
          ('001', '001', 'Mvita'),

          -- Kisumu (042)
          ('042', '042-KSC', 'Kisumu Central'),
          ('042', '042-KSE', 'Kisumu East'),
          ('042', '042-KSW', 'Kisumu West'),
          ('042', '042-SME', 'Seme'),
          ('042', '042-NYD', 'Nyando'),
          ('042', '042-MHR', 'Muhoroni'),
          ('042', '042-NYK', 'Nyakach'),

          -- Garissa (007 - key border / cholera surveillance point)
          ('007', '007-GTW', 'Garissa Township'),
          ('007', '007-BLB', 'Balambala'),
          ('007', '007-LGD', 'Lagdera'),
          ('007', '007-DDB', 'Dadaab'),
          ('007', '007-FAF', 'Fafi'),
          ('007', '007-IJR', 'Ijara'),

          -- Busia (040 - key border crossing / Mpox point of entry)
          ('040', '040-TSN', 'Teso North'),
          ('040', '040-TSS', 'Teso South'),
          ('040', '040-NMB', 'Nambale'),
          ('040', '040-MTY', 'Matayos'),
          ('040', '040-BTL', 'Butula'),
          ('040', '040-FNY', 'Funyula'),
          ('040', '040-BDL', 'Budalangi'),

          -- Nakuru (032)
          ('032', '032-NKE', 'Nakuru Town East'),
          ('032', '032-NKW', 'Nakuru Town West'),
          ('032', '032-NVS', 'Naivasha'),
          ('032', '032-GLG', 'Gilgil'),
          ('032', '032-RNG', 'Rongai'),
          ('032', '032-SBK', 'Subukia'),
          ('032', '032-MLO', 'Molo'),
          ('032', '032-NJR', 'Njoro'),

          -- Uasin Gishu (027)
          ('027', '027-ANK', 'Ainabkoi'),
          ('027', '027-KPS', 'Kapseret'),
          ('027', '027-KSS', 'Kesses'),
          ('027', '027-MBN', 'Moiben'),
          ('027', '027-SOY', 'Soy'),
          ('027', '027-TRB', 'Turbo'),

          -- Kilifi (003)
          ('003', '003-KLN', 'Kilifi North'),
          ('003', '003-KLS', 'Kilifi South'),
          ('003', '003-KLL', 'Kaloleni'),
          ('003', '003-RBA', 'Rabai'),
          ('003', '003-GNZ', 'Ganze'),
          ('003', '003-MLD', 'Malindi'),
          ('003', '003-MGR', 'Magarini'),

          -- Mandera (009)
          ('009', '009-MDE', 'Mandera East'),
          ('009', '009-MDW', 'Mandera West'),
          ('009', '009-MDN', 'Mandera North'),
          ('009', '009-MDS', 'Mandera South'),
          ('009', '009-BNS', 'Banissa'),
          ('009', '009-LFY', 'Lafey'),

          -- Turkana (023)
          ('023', '023-TCC', 'Turkana Central'),
          ('023', '023-TCE', 'Turkana East'),
          ('023', '023-TCN', 'Turkana North'),
          ('023', '023-TCS', 'Turkana South'),
          ('023', '023-TCW', 'Turkana West'),
          ('023', '023-LKI', 'Loima'),

          -- Kiambu (022)
          ('022', '022-THK', 'Thika Town'),
          ('022', '022-RUIR', 'Ruiru'),
          ('022', '022-JUJ', 'Juja'),
          ('022', '022-GTH', 'Githunguri'),
          ('022', '022-KMB', 'Kiambu'),
          ('022', '022-KBN', 'Kabete'),
          ('022', '022-KKU', 'Kikuyu'),
          ('022', '022-LMR', 'Limuru'),

          -- Machakos (016)
          ('016', '016-MCK', 'Machakos Town'),
          ('016', '016-MAV', 'Mavoko'),
          ('016', '016-KNG', 'Kangundo'),
          ('016', '016-MTL', 'Matungulu'),
          ('016', '016-KTM', 'Kathiani'),
          ('016', '016-YTA', 'Yatta')
      )
      INSERT INTO "sub_counties" ("county_id", "code", "name")
      SELECT
        c."id",
        s.sub_code,
        s.sub_name
      FROM sub_county_data s
      INNER JOIN county_lookup c ON c."code" = s.county_code
      ON CONFLICT ("county_id", "name") DO NOTHING;
    `);
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // Non-destructive rollback for reference data
  }
}
