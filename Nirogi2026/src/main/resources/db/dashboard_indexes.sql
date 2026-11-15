-- =====================================================================
-- Phase 2 Step 1 - Dashboard supporting indexes
-- Apply manually on DEV / PROD (those profiles do NOT use ddl-auto).
-- On LOCAL (ddl-auto=update) Hibernate creates these from the @Index
-- annotations on ScreeningRecord automatically.
--
-- MySQL 8 has no "CREATE INDEX IF NOT EXISTS"; guard by checking
-- information_schema or run once and ignore "Duplicate key name" errors.
-- =====================================================================

-- Screening aggregates (GROUP BY status/category/district/doctor)
CREATE INDEX idx_screening_district  ON screening_record (district_id);
CREATE INDEX idx_screening_doctor    ON screening_record (doctor_id);
CREATE INDEX idx_screening_category  ON screening_record (screening_category);

-- (idx_screening_status and idx_screening_date already exist on the entity.)
-- (idx_indicator_diagnosis on screening_clinical_indicator(diagnosis_code)
--  already exists and powers the diseaseStats query.)

-- ---------------------------------------------------------------------
-- Income-band pipeline (pipelineByIncome): no new index required.
--   * screening_record -> beneficiary is a PK lookup on beneficiary.id.
--   * the revisited derived table (GROUP BY beneficiary_id HAVING COUNT(*) > 1)
--     is served by the existing idx_screening_beneficiary.
--   * beneficiary.age / beneficiary.income are only read from rows the join has
--     already fetched, so indexing them would not be used.
-- ---------------------------------------------------------------------
