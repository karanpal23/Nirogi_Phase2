-- =====================================================================
-- Phase 2 Step 2 - Beneficiary search indexes
-- Apply manually on DEV / PROD (those profiles do NOT use ddl-auto).
-- On LOCAL (ddl-auto=update) Hibernate creates idx_mobile_no from the
-- @Index annotation on the Beneficiary entity automatically.
--
-- !! WARNING - 2+ CRORE TABLE !!
-- Adding an index to a ~20M+ row table is a heavy operation. On MySQL 8 a
-- plain CREATE INDEX uses online DDL (ALGORITHM=INPLACE, LOCK=NONE) and
-- allows concurrent reads/writes, but still takes time and IO. For very
-- large/busy tables prefer a low-impact tool such as
-- pt-online-schema-change or gh-ost, and run during a low-traffic window.
-- =====================================================================

-- Name-prefix + mobile search path (mobile is the selective predicate).
CREATE INDEX idx_mobile_no ON beneficiary (mobile_no) ALGORITHM=INPLACE, LOCK=NONE;

-- Optional: if name-prefix searches without a mobile are ever enabled, a
-- prefix index on first_name helps. Tune the prefix length to your data.
-- CREATE INDEX idx_first_name ON beneficiary (first_name(20)) ALGORITHM=INPLACE, LOCK=NONE;

-- Optional: if district-scoped PPP lookups become hot, a composite helps:
-- CREATE INDEX idx_district_ppp ON beneficiary (district, ppp_id) ALGORITHM=INPLACE, LOCK=NONE;

-- (idx_member_id and idx_ppp_id already exist on the entity.)
-- Keyset browse (/beneficiary/records) walks the PRIMARY KEY (id) - no extra index needed.
