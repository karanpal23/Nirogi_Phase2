# NIROGI Haryana - Database Schema

## Overview

NIROGI uses MySQL 8 with Hibernate-managed schema (`ddl-auto=update` in dev). The schema is organized around the core screening workflow.

## Entity Relationship Summary

```
  +-----------+       +-------------+       +-----------------+
  |   User    |------>|  Screening  |<------|  Beneficiary    |
  +-----------+       +------+------+       +-----------------+
       |                     |                     |
       |              +------v------+              |
       |              | ScreeningData|             |
       |              +------+------+              |
       |                     |                     |
       |              +------v------+              |
       |              |  LabOrder   |              |
       |              +------+------+              |
       |                     |                     |
       |              +------v------+              |
       |              |  LabTest    |              |
       |              +-------------+              |
       |                                           |
  +----v------+                            +-------v-------+
  | District  |<-------------------------->|   Facility    |
  +-----------+                            +---------------+
       ^                                          ^
       |                                          |
  +----+------+                            +------+--------+
  |FacilityType|                           | Designation   |
  +-----------+                            +---------------+
```

## Core Tables

### beneficiary
The largest table (~2 crore / 20M+ rows). PPP family/member data synced from external sources.

| Column                     | Type          | Description                           |
|----------------------------|---------------|---------------------------------------|
| id                         | BIGINT (PK)   | Auto-increment ID                     |
| member_id                  | VARCHAR       | Unique member identifier              |
| ppp_id                     | VARCHAR       | PPP family ID (shared by family members) |
| first_name                 | VARCHAR       | First name                            |
| last_name                  | VARCHAR       | Last name                             |
| father_husband_firstname   | VARCHAR       | Father/husband first name             |
| father_husband_lastname    | VARCHAR       | Father/husband last name              |
| date_of_birth              | DATE          | Date of birth                         |
| age                        | INT           | Age                                   |
| gender                     | VARCHAR       | M/F/Other                             |
| mobile_no                  | VARCHAR       | 10-digit mobile number                |
| address                    | TEXT          | Full address                          |
| district                   | VARCHAR       | District name (denormalized)          |
| district_lgd               | VARCHAR       | District LGD code                     |
| block_town_city            | VARCHAR       | Block/town/city                       |
| block_lgd                  | VARCHAR       | Block LGD code                        |
| ward_village               | VARCHAR       | Ward/village                          |
| ward_lgd                   | VARCHAR       | Ward LGD code                         |
| income                     | DOUBLE        | Annual income (Rs.)                   |

### screening
Core screening records linking a beneficiary to a doctor's examination.

| Column         | Type          | Description                                  |
|----------------|---------------|----------------------------------------------|
| id             | BIGINT (PK)   | Auto-increment ID                            |
| reference_id   | VARCHAR (UQ)  | Unique screening reference (e.g. SCR-...)    |
| member_id      | VARCHAR (FK)  | -> beneficiary.member_id                     |
| category       | ENUM          | CAT1-CAT6                                    |
| status         | ENUM          | PENDING/PENDING_LAB/PARTIAL_COMPLETED/COMPLETED/REFERRED |
| district_id    | BIGINT (FK)   | -> district.id                               |
| facility_id    | BIGINT (FK)   | -> facility.id                               |
| doctor_id      | BIGINT (FK)   | -> user.id (the doctor who created it)       |
| lab_required   | BOOLEAN       | Whether lab tests are needed                 |
| screening_date | DATETIME      | When the screening was created               |

### screening_data
Clinical form data stored as JSON strings per section.

| Column                | Type          | Description                             |
|-----------------------|---------------|-----------------------------------------|
| id                    | BIGINT (PK)   | Auto-increment ID                       |
| reference_id          | VARCHAR (FK)  | -> screening.reference_id               |
| category              | ENUM          | CAT1-CAT6                               |
| history_section       | TEXT          | JSON: patient history                   |
| general_exam_section  | TEXT          | JSON: general examination               |
| systemic_section      | TEXT          | JSON: systemic examination              |
| mandatory_section     | TEXT          | JSON: mandatory tests                   |
| diagnosis_section     | TEXT          | JSON: diagnosis                         |
| prescription_section  | TEXT          | JSON: prescription                      |

### lab_order
Lab test orders associated with screenings.

| Column         | Type          | Description                                |
|----------------|---------------|--------------------------------------------|
| id             | BIGINT (PK)   | Auto-increment ID                          |
| reference_id   | VARCHAR (FK)  | -> screening.reference_id                  |
| status         | ENUM          | ORDERED/PARTIAL_COMPLETED/COMPLETED/CANCELLED |
| ordered_at     | DATETIME      | Order creation time                        |
| due_at         | DATETIME      | Expected completion time                   |

### lab_test
Individual test items within a lab order.

| Column         | Type          | Description                               |
|----------------|---------------|-------------------------------------------|
| id             | BIGINT (PK)   | Auto-increment ID                         |
| lab_order_id   | BIGINT (FK)   | -> lab_order.id                           |
| test_code      | VARCHAR       | Test code (e.g. CBC, RBS)                 |
| test_name      | VARCHAR       | Human-readable test name                  |
| status         | ENUM          | PENDING/COMPLETED/REJECTED                |
| result_value   | VARCHAR       | Result value                              |
| remarks        | VARCHAR       | Additional remarks                        |
| normal_range   | VARCHAR       | Reference range                           |

## Administrative Tables

### app_user
System user accounts (doctors, admins, nodal officers).

| Column           | Type          | Description                              |
|------------------|---------------|------------------------------------------|
| id               | BIGINT (PK)   | Auto-increment ID                        |
| username         | VARCHAR (UQ)  | Auto-generated login username            |
| password         | VARCHAR       | BCrypt-hashed password                   |
| role             | ENUM          | SUPERADMIN/ADMIN/DOCTOR/NODAL_OFFICER    |
| first_name       | VARCHAR       | First name                               |
| last_name        | VARCHAR       | Last name                                |
| mobile           | VARCHAR       | 10-digit mobile                          |
| email            | VARCHAR       | Email address                            |
| district_id      | BIGINT (FK)   | -> district.id                           |
| facility_id      | BIGINT (FK)   | -> facility.id                           |
| designation_id   | BIGINT (FK)   | -> designation.id                        |
| facility_type_id | BIGINT (FK)   | -> facility_type.id                      |
| is_active        | BOOLEAN       | Active/disabled                          |

### district, facility, facility_type, designation
Master data tables for organizational hierarchy.

### eligibility_scheme
Scheme definitions with age and income criteria.

| Column        | Type          | Description                                |
|---------------|---------------|--------------------------------------------|
| id            | BIGINT (PK)   | Auto-increment ID                          |
| scheme_code   | VARCHAR (UQ)  | Unique code (e.g. NIROGI_GOLD)             |
| scheme_name   | VARCHAR       | Display name                               |
| min_age       | INT           | Minimum eligible age                       |
| max_age       | INT           | Maximum eligible age                       |
| income_limit  | DOUBLE        | Income ceiling (Rs.)                       |
| income_based  | BOOLEAN       | Whether income check applies               |
| status        | ENUM          | ACTIVE/INACTIVE                            |

## Indexing Strategy

The beneficiary table (20M+ rows) relies on:
- Primary key index on `id` (keyset cursor pagination)
- Index on `ppp_id` (family lookup, search)
- Index on `member_id` (screening joins)
- Index on `district` (district-scoped queries)

The screening table uses:
- Index on `reference_id` (unique lookup)
- Composite indexes for dashboard aggregation queries (status, category, district_id, doctor_id)
