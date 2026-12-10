-- =====================================================================
-- Flyway-ready migration: Phase 2 performance indexes
-- =====================================================================
-- NOTE: Flyway is NOT yet enabled in this project (no flyway-core dependency),
-- so this file does NOT run automatically. It is provided so the team can adopt
-- Flyway deliberately against the existing (large, populated) database.
--
-- Recommended adoption (do once, in a maintenance window):
--   1. Add the dependency:  org.flywaydb:flyway-core  (version managed by Boot 2.7)
--   2. Configure (so Flyway does not try to recreate the existing schema):
--        spring.flyway.enabled=true
--        spring.flyway.baseline-on-migrate=true
--        spring.flyway.baseline-version=1
--        spring.jpa.hibernate.ddl-auto=validate     # stop auto-DDL once Flyway owns schema
--   3. Treat the current production schema as baseline V1; this V2 then applies the
--      indexes below. On the 2+ crore `beneficiary` table, prefer online DDL
--      (ALGORITHM=INPLACE, LOCK=NONE) or pt-online-schema-change in a low-traffic window.
--
-- Until Flyway is adopted, apply these statements manually (they mirror the
-- @Index annotations created in Steps 1-2 and the standalone db/*.sql files).
-- =====================================================================

-- Step 1: dashboard GROUP BY support on screening_record
CREATE INDEX idx_screening_district  ON screening_record (district_id);
CREATE INDEX idx_screening_doctor    ON screening_record (doctor_id);
CREATE INDEX idx_screening_category  ON screening_record (screening_category);

-- Step 2: beneficiary name-prefix + mobile search support
CREATE INDEX idx_mobile_no ON beneficiary (mobile_no) ALGORITHM=INPLACE, LOCK=NONE;

-- (idx_screening_status, idx_screening_date, idx_member_id, idx_ppp_id,
--  idx_indicator_diagnosis already exist on their entities.)

-- =====================================================================
-- Step 5: user audit-history tables (new). On LOCAL these are created by
-- ddl-auto=update; DEV/PROD must run the DDL below (they have no auto-DDL).
-- =====================================================================
CREATE TABLE IF NOT EXISTS user_role_history (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    user_id     BIGINT,
    old_role    VARCHAR(64),
    new_role    VARCHAR(64),
    changed_by  BIGINT,
    changed_at  DATETIME,
    PRIMARY KEY (id),
    KEY idx_role_hist_user (user_id)
);

CREATE TABLE IF NOT EXISTS user_status_history (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    user_id     BIGINT,
    old_active  BIT(1),
    new_active  BIT(1),
    changed_by  BIGINT,
    reason      VARCHAR(255),
    changed_at  DATETIME,
    PRIMARY KEY (id),
    KEY idx_status_hist_user (user_id)
);
