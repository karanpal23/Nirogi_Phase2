-- =====================================================================
-- Family-list export (Nodal Officer "download family list" feature)
-- Apply manually on DEV / PROD (Flyway is not enabled - see V2's header note;
-- these DDL-only statements are provided for the team to run by hand).
--
-- !! WARNING - 2+ CRORE TABLE !!
-- `beneficiary.district` currently has NO index (only member_id, ppp_id,
-- mobile_no do). The new /beneficiary/export/family-list/csv endpoint filters
-- by district (+ optional income range) on the full table, so without this
-- index every download is a full table scan. Add it during a low-traffic
-- window; ALGORITHM=INPLACE / LOCK=NONE keeps it online on MySQL 8.
-- =====================================================================

CREATE INDEX idx_beneficiary_district_income ON beneficiary (district, income) ALGORITHM=INPLACE, LOCK=NONE;
