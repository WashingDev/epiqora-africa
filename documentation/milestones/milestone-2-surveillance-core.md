# Milestone 2: Surveillance Core & Epidemiological Data Platform

## 1. Overview & Scope
Milestone 2 operationalizes OutbreakWatch Africa (Epiqora) by introducing the core epidemiological surveillance engine, disease taxonomy, national geographic boundaries for Kenya, tenant-scoped data access, audit provenance, and development fixtures.

---

## 2. Milestone Deliverables

### 1. Disease Catalogue & Classifications
- **Disease Classifications**: Groupings such as Viral Hemorrhagic Fevers (VHF), Acute Respiratory Infections, Enteric & Waterborne, Vector-Borne, and Vaccine-Preventable Diseases.
- **Disease Definitions**: Pathogen-level entities with ICD-10/ICD-11 codes, Africa CDC / WHO priority tier, notification urgency, and case definitions.

### 2. Kenya Geographic Hierarchy
- **Counties**: Canonical dataset of Kenya's 47 counties (Mombasa 001 to Nairobi 047) with ISO/KNBS identifiers and geospatial centroid coordinates.
- **Sub-Counties**: Official administrative sub-counties mapped to counties to support granular outbreak detection, contact tracing, and spatial analysis.

### 3. Surveillance Reports & Case Records
- **Case Records (Linelists)**: Individual case notifications with pseudonymized identifiers, patient demographics, clinical symptoms, symptom onset date, lab verification status, case classification (`SUSPECTED`, `PROBABLE`, `CONFIRMED`, `DISCARDED`), and outcome.
- **Surveillance Reports (Aggregate / IDSR)**: Standard periodic submissions (epi-week, monthly) aggregating suspected cases, confirmed cases, deaths, and inpatient metrics.

### 4. Organization-Scoped Multi-Tenancy
- Strict isolation using `OrganizationContextGuard` (`X-Organization-Id`) and `@RequirePermissions(...)`.
- Role-based permissions matching the existing RBAC catalogue:
  - `surveillance.read`: Organization-level case view.
  - `surveillance.submit`: Case and report submission.
  - `data_quality.review`: Quality checks and case status validation.

### 5. Data Validation, Provenance & Auditability
- Ingestion validation (preventing invalid temporal sequences, e.g., onset after report date).
- Provenance tracking (ingestion channel, reporting facility, actor user ID).
- Atomic audit logging using `AuditLogsService` for any clinical status reclassifications or corrections.

### 6. Synthetic Data Engine
- Deterministic epidemiological fixtures and seed scripts simulating multi-county outbreak clusters (e.g., Cholera, Mpox, Measles) across facilities to enable realistic frontend rendering, API benchmarking, and automated testing.

---

## 3. Database Schema Blueprint

```plaintext
1. Reference Tables:
   - disease_classifications (id, code, name, description, is_active)
   - diseases (id, classification_id, code, name, icd10_code, icd11_code, who_priority, mandatory_reporting, incubation_days_min, incubation_days_max, is_active)
   - counties (id, code, name, capital, latitude, longitude)
   - sub_counties (id, county_id, code, name)

2. Surveillance Tables:
   - case_records (id, organization_id, disease_id, county_id, sub_county_id, case_tracking_id, age_years, sex, symptom_onset_date, reporting_date, classification, outcome, lab_confirmed, created_by_user_id, created_at, updated_at)
   - surveillance_reports (id, organization_id, disease_id, county_id, period_type, period_year, period_unit, suspected_cases, confirmed_cases, deaths, status, submitted_by_user_id, created_at, updated_at)
```
