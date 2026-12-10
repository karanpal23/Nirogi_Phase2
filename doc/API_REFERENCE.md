# NIROGI Haryana - API Reference

**Base URL:** `http://<host>:<port>`
**Content-Type:** `application/json` (unless noted otherwise)
**Authentication:** Cookie-based JWT (`NIROGI_JWT` HttpOnly cookie set on login)

---

## Table of Contents

1. [Authentication](#1-authentication)
2. [Dashboard](#2-dashboard)
3. [Beneficiary Search](#3-beneficiary-search)
4. [Beneficiary Sync](#4-beneficiary-sync)
5. [Beneficiary Export](#5-beneficiary-export)
6. [Screening](#6-screening)
7. [Screening Data](#7-screening-data)
8. [Lab Workflow](#8-lab-workflow)
9. [Reports](#9-reports)
10. [User Management](#10-user-management)
11. [Master Data](#11-master-data)
12. [Eligibility](#12-eligibility)
13. [Common Models](#13-common-models)
14. [Error Handling](#14-error-handling)
15. [Enumerations](#15-enumerations)

---

## 1. Authentication

### POST `/auth/login`

Login and receive a session cookie.

**Access:** Public (no token required)

**Request Body:**
```json
{
  "username": "string",
  "password": "string"
}
```

**Response:** `200 OK`
```json
{
  "username": "admin01",
  "role": "ADMIN",
  "firstName": "Rajesh",
  "lastName": "Kumar",
  "districtId": 1,
  "facilityId": 5,
  "districtName": "Ambala",
  "facilityName": "CHC Ambala City"
}
```

**Side-effect:** Sets `NIROGI_JWT` HttpOnly cookie on the response.

---

### POST `/auth/logout`

Invalidate the current session and clear the JWT cookie.

**Access:** Authenticated

**Response:** `200 OK` (empty body)

---

### GET `/auth/me`

Return the currently authenticated user's profile.

**Access:** Authenticated

**Response:** `200 OK` - Same shape as login response (`AuthResponseDTO`).

---

## 2. Dashboard

### GET `/dashboard/summary`

Aggregated dashboard statistics scoped to the caller's role.

**Access:** `SUPERADMIN`, `ADMIN`, `DOCTOR`, `NODAL_OFFICER`

**Scoping:**
- SUPERADMIN / ADMIN: statewide data
- NODAL_OFFICER: own district only
- DOCTOR: own screenings only

**Response:** `200 OK`
```json
{
  "totalScreenings": 15420,
  "pendingLabReports": 342,
  "completedReports": 12800,
  "referrals": 580,
  "totalBeneficiaries": 2500000,
  "totalFamilies": 650000,
  "categoryCounts": {
    "CAT1": 1200,
    "CAT2": 2300,
    "CAT3": 3100,
    "CAT4": 4500,
    "CAT5": 2800,
    "CAT6": 1520
  },
  "pipelineByIncome": {
    "OVERALL": {
      "total": 15420,
      "completed": 12800,
      "pendingLab": 342,
      "referred": 580,
      "revisited": 1200,
      "seniors70Plus": 850
    },
    "UPTO_1_8L": { "..." : "..." },
    "ABOVE_1_8_TO_3L": { "..." : "..." },
    "ABOVE_3L": { "..." : "..." }
  },
  "districtWiseScreenings": [
    { "district": "Ambala", "count": 1420 }
  ],
  "categoriesByDistrict": [
    {
      "district": "Ambala",
      "categoryCounts": { "CAT1": 100, "CAT2": 200, "..." : "..." },
      "total": 1420
    }
  ],
  "pendingLabByDistrict": [
    { "district": "Ambala", "count": 45 }
  ],
  "diseaseStats": [
    { "diagnosis": "HYPERTENSION", "count": 320 }
  ],
  "doctorProductivity": [
    { "doctorName": "Dr. Sharma", "completed": 150, "pendingLab": 12 }
  ],
  "dailyTrend": [
    { "date": "2026-10-19", "count": 120 }
  ],
  "generatedAt": "2026-11-17T10:30:00Z"
}
```

**Notes:**
- Results are cached for 30 seconds (configurable via `dashboard.summary.cache-ttl-seconds`).
- Cache is invalidated immediately on screening/lab write events.
- `pipelineByIncome` always returns all four bands (OVERALL, UPTO_1_8L, ABOVE_1_8_TO_3L, ABOVE_3L), zero-filled.
- `dailyTrend` always contains exactly 30 data points (last 30 days, zero-filled).
- District/diagnosis/doctor lists are capped at top N (default 20, configurable via `dashboard.summary.top-n`).

---

### GET `/dashboard/pending-lab-by-district`

Pending lab counts per district for a given time window.

**Access:** `SUPERADMIN`, `ADMIN`, `DOCTOR`, `NODAL_OFFICER`

**Query Parameters:**

| Parameter | Type   | Default | Description                                  |
|-----------|--------|---------|----------------------------------------------|
| `window`  | string | `WEEK`  | One of: `WEEK`, `MONTH`, `YEAR`, `OVERALL`   |

**Response:** `200 OK`
```json
[
  { "district": "Ambala", "count": 45 },
  { "district": "Karnal", "count": 38 }
]
```

---

## 3. Beneficiary Search

### POST `/beneficiary/search`

Paged beneficiary search by PPP ID, name, or mobile number.

**Access:** `SUPERADMIN`, `ADMIN`, `DOCTOR`, `NODAL_OFFICER`

**Request Body:**
```json
{
  "pppId": "string (optional)",
  "districtId": "string (optional, district name e.g. 'Ambala')",
  "firstName": "string (optional)",
  "mobileNo": "string (optional)",
  "page": 0,
  "size": 20
}
```

**Search modes:**
1. By `pppId` (primary)
2. By `firstName` + `mobileNo` (secondary)

**Response:** `200 OK` - [PageResponse](#pageresponse)\<BeneficiarySearchResponse\>
```json
{
  "content": [
    {
      "beneficiaryId": 12345,
      "memberId": "MEM001",
      "pppId": "PPP123456",
      "firstName": "Ravi",
      "lastName": "Sharma",
      "fatherHusbandFirstname": "Suresh",
      "dateOfBirth": "1985-06-15",
      "gender": "M",
      "mobileNo": "9876543210",
      "district": "Ambala",
      "income": 150000.0,
      "lastScreeningDate": "2026-11-10T14:30:00"
    }
  ],
  "totalElements": 150,
  "totalPages": 8,
  "page": 0,
  "size": 20,
  "hasNext": true
}
```

---

### GET `/beneficiary/family/{pppId}`

All members of a family (same PPP ID).

**Access:** `SUPERADMIN`, `ADMIN`, `DOCTOR`, `NODAL_OFFICER`

**Path Parameters:**

| Parameter | Type   | Description          |
|-----------|--------|----------------------|
| `pppId`   | string | PPP family ID        |

**Response:** `200 OK` - Array of `BeneficiarySearchResponse`

---

### GET `/beneficiary/records`

Keyset (cursor-based) browse of the full beneficiary table. Designed for large datasets (2+ crore rows).

**Access:** `SUPERADMIN`, `ADMIN`, `DOCTOR`, `NODAL_OFFICER`

**Query Parameters:**

| Parameter | Type    | Default | Description                              |
|-----------|---------|---------|------------------------------------------|
| `cursor`  | long    | -       | Omit for first page; pass returned value |
| `limit`   | int     | `20`    | Records per page                         |

**Response:** `200 OK` - [PageResponse](#pageresponse)\<BeneficiarySearchResponse\>

**Notes:**
- `totalElements` and `totalPages` are `-1` for keyset responses (no COUNT query).
- Pass the returned `cursor` value as the next request's `cursor` parameter.

---

## 4. Beneficiary Sync

### POST `/beneficiary/sync`

Bulk import/update beneficiary records from an external PPP data source.

**Access:** Authenticated

**Request Body:**
```json
{
  "batchId": "BATCH-2026-001",
  "beneficiaries": [
    {
      "memberId": "MEM001",
      "pppId": "PPP123456",
      "firstName": "Ravi",
      "lastName": "Sharma",
      "fatherHusbandFirstname": "Suresh",
      "fatherHusbandLastname": "Sharma",
      "blockTownCity": "Ambala City",
      "wardVillage": "Ward 5",
      "district": "Ambala",
      "districtLgd": "001",
      "blockLgd": "001001",
      "wardLgd": "001001001",
      "income": 150000.0,
      "age": 41,
      "dateOfBirth": "1985-06-15",
      "gender": "M",
      "mobileNo": "9876543210",
      "address": "House 42, Main Road"
    }
  ]
}
```

**Validation:**
- `batchId` is required (not blank)
- `beneficiaries` must not be empty

**Response:** `200 OK`
```json
{
  "success": 4800,
  "failed": 15,
  "skipped": 185
}
```

**Configuration:**
- Max batch size: `beneficiary.sync.max-batch-size` (default 5000)
- Chunk size for JDBC batching: `beneficiary.sync.chunk-size` (default 500)

---

## 5. Beneficiary Export

### POST `/beneficiary/export/family-list/csv`

Stream a CSV export of the PPP family/beneficiary roster.

**Access:** `SUPERADMIN`, `ADMIN`, `NODAL_OFFICER`

**Request Body (optional):**
```json
{
  "districtId": 1,
  "incomeBand": "UPTO_1_8L"
}
```

| Field        | Type   | Description                                                             |
|--------------|--------|-------------------------------------------------------------------------|
| `districtId` | long   | Only honored for SUPERADMIN/ADMIN. NODAL_OFFICER auto-scoped.           |
| `incomeBand` | string | `UPTO_1_8L`, `ABOVE_1_8_TO_3L`, or `OVERALL` (default)                 |

**Response:** `200 OK`
- Content-Type: `text/csv`
- Content-Disposition: `attachment; filename=family-list.csv`
- Body: Streamed CSV data

---

## 6. Screening

### POST `/screening/create`

Create a new screening record for a beneficiary.

**Access:** Authenticated (doctor context extracted from JWT)

**Request Body:**
```json
{
  "memberId": "MEM001",
  "category": "CAT4",
  "districtId": 1,
  "facilityId": 5,
  "labRequired": true
}
```

**Response:** `200 OK`
```json
{
  "referenceId": "SCR-20261117-00042",
  "status": "PENDING_LAB",
  "eligibleScheme": "NIROGI_GOLD",
  "message": "Screening created successfully"
}
```

---

### POST `/screening/create-with-data`

Create a screening with full clinical data in a single request.

**Access:** Authenticated

**Request Body:**
```json
{
  "memberId": "MEM001",
  "category": "CAT4",
  "districtId": 1,
  "facilityId": 5,
  "labRequired": true,
  "labTests": ["CBC", "LIPID_PROFILE", "RBS"],
  "historySection": "{...JSON string...}",
  "generalExamSection": "{...JSON string...}",
  "systemicSection": "{...JSON string...}",
  "mandatorySection": "{...JSON string...}",
  "diagnosisSection": "{...JSON string...}",
  "prescriptionSection": "{...JSON string...}"
}
```

**Notes:**
- Each section field is a JSON string (not a nested object) — the backend stores it as-is.
- The JSON structure within each section is category-specific (CAT1-CAT6 have different form schemas).

**Response:** `200 OK` - Same as `/screening/create`

---

### POST `/screening/lab-result`

Submit a lab result reference for a screening (simple flow).

**Access:** Authenticated

**Request Body:**
```json
{
  "referenceId": "SCR-20261117-00042"
}
```

**Response:** `200 OK` - `ScreeningResponseDTO`

---

### GET `/screening/history/{memberId}`

Full screening history for a beneficiary, newest first.

**Access:** Authenticated

**Path Parameters:**

| Parameter  | Type   | Description            |
|------------|--------|------------------------|
| `memberId` | string | Beneficiary member ID  |

**Response:** `200 OK`
```json
[
  {
    "referenceId": "SCR-20261117-00042",
    "category": "CAT4",
    "status": "COMPLETED",
    "screeningDate": "2026-11-17T14:30:00"
  }
]
```

---

## 7. Screening Data

### POST `/screening-data/save`

Save or update clinical form data for an existing screening.

**Access:** Authenticated

**Request Body:**
```json
{
  "referenceId": "SCR-20261117-00042",
  "historySection": "{...JSON string...}",
  "generalExamSection": "{...JSON string...}",
  "systemicSection": "{...JSON string...}",
  "mandatorySection": "{...JSON string...}",
  "diagnosisSection": "{...JSON string...}",
  "prescriptionSection": "{...JSON string...}"
}
```

**Response:** `200 OK`
```json
{
  "referenceId": "SCR-20261117-00042",
  "message": "Screening data saved"
}
```

---

### GET `/screening-data/{referenceId}`

Retrieve saved clinical form data for a screening.

**Access:** Authenticated

**Path Parameters:**

| Parameter     | Type   | Description                |
|---------------|--------|----------------------------|
| `referenceId` | string | Screening reference ID     |

**Response:** `200 OK`
```json
{
  "referenceId": "SCR-20261117-00042",
  "category": "CAT4",
  "historySection": "{...JSON string...}",
  "generalExamSection": "{...JSON string...}",
  "systemicSection": "{...JSON string...}",
  "mandatorySection": "{...JSON string...}",
  "diagnosisSection": "{...JSON string...}",
  "prescriptionSection": "{...JSON string...}"
}
```

---

## 8. Lab Workflow

### POST `/lab/order`

Create a lab order for a screening that requires lab tests.

**Access:** Authenticated

**Request Body:**
```json
{
  "referenceId": "SCR-20261117-00042",
  "tests": ["CBC", "LIPID_PROFILE", "RBS"]
}
```

**Response:** `200 OK`
```json
{
  "message": "Lab order created"
}
```

---

### GET `/lab/tests/{referenceId}`

Get the lab order and test details for a screening.

**Access:** Authenticated

**Path Parameters:**

| Parameter     | Type   | Description              |
|---------------|--------|--------------------------|
| `referenceId` | string | Screening reference ID   |

**Response:** `200 OK`
```json
{
  "referenceId": "SCR-20261117-00042",
  "status": "ORDERED",
  "tests": [
    {
      "testCode": "CBC",
      "testName": "Complete Blood Count",
      "status": "PENDING",
      "resultValue": null,
      "remarks": null,
      "normalRange": "4.5-11.0 x10^9/L"
    }
  ]
}
```

---

### GET `/lab/pending`

Get the pending lab queue (all ordered, not-yet-completed lab orders).

**Access:** Authenticated

**Response:** `200 OK`
```json
[
  {
    "referenceId": "SCR-20261117-00042",
    "memberId": "MEM001",
    "patientName": "Ravi Sharma",
    "category": "CAT4",
    "tests": ["CBC", "LIPID_PROFILE"],
    "orderedAt": "2026-11-17T10:30:00",
    "dueAt": "2026-11-18T10:30:00",
    "status": "ORDERED",
    "overdue": false
  }
]
```

---

### POST `/lab/results`

Submit lab test results for a screening.

**Access:** Authenticated

**Request Body:**
```json
{
  "referenceId": "SCR-20261117-00042",
  "results": [
    {
      "testCode": "CBC",
      "resultValue": "7.5",
      "remarks": "Within normal range",
      "normalRange": "4.5-11.0 x10^9/L"
    },
    {
      "testCode": "RBS",
      "resultValue": "142",
      "remarks": "Borderline high",
      "normalRange": "70-140 mg/dL"
    }
  ]
}
```

**Response:** `200 OK`
```json
{
  "message": "Lab results submitted"
}
```

**Side-effect:** May transition the screening status to `COMPLETED` and invalidate the dashboard cache.

---

## 9. Reports

All report endpoints accept a `ReportFilterDTO` body and stream the result as a downloadable file. Each report type has both CSV and Excel variants.

**Access:** `SUPERADMIN`, `ADMIN`, `DOCTOR`, `NODAL_OFFICER` (role-based scoping applies)

**Role scoping rules:**
- **DOCTOR:** Restricted to beneficiary-group reports only (beneficiary, income-beneficiary, revisited-beneficiary, senior-citizen, daily-entries), forced to own facility.
- **NODAL_OFFICER:** Auto-scoped to own district.
- **SUPERADMIN / ADMIN:** Full access to all reports with optional filters.

### Common Request Body (ReportFilterDTO)

```json
{
  "districtId": 1,
  "facilityId": 5,
  "category": "CAT4",
  "status": "COMPLETED",
  "diagnosis": "HYPERTENSION",
  "fromDate": "2026-01-01",
  "toDate": "2026-11-17"
}
```

All fields are optional. Dates are `YYYY-MM-DD` format.

### Report Endpoints

| Endpoint                                | Format | Filename                          |
|-----------------------------------------|--------|-----------------------------------|
| `POST /reports/beneficiary/csv`         | CSV    | beneficiary-report.csv            |
| `POST /reports/beneficiary/excel`       | Excel  | beneficiary-report.xlsx           |
| `POST /reports/cumulative/csv`          | CSV    | cumulative-report.csv             |
| `POST /reports/cumulative/excel`        | Excel  | cumulative-report.xlsx            |
| `POST /reports/user/csv`               | CSV    | user-report.csv                   |
| `POST /reports/user/excel`             | Excel  | user-report.xlsx                  |
| `POST /reports/income-beneficiary/csv`  | CSV    | income-beneficiary-report.csv     |
| `POST /reports/income-beneficiary/excel`| Excel  | income-beneficiary-report.xlsx    |
| `POST /reports/income-cumulative/csv`   | CSV    | income-cumulative-report.csv      |
| `POST /reports/income-cumulative/excel` | Excel  | income-cumulative-report.xlsx     |
| `POST /reports/revisited-beneficiary/csv`  | CSV | revisited-beneficiary-report.csv  |
| `POST /reports/revisited-beneficiary/excel`| Excel| revisited-beneficiary-report.xlsx |
| `POST /reports/revisited-cumulative/csv`   | CSV | revisited-cumulative-report.csv   |
| `POST /reports/revisited-cumulative/excel` | Excel| revisited-cumulative-report.xlsx |
| `POST /reports/senior-citizen/csv`      | CSV    | senior-citizen-report.csv         |
| `POST /reports/senior-citizen/excel`    | Excel  | senior-citizen-report.xlsx        |
| `POST /reports/daily-entries/csv`       | CSV    | daily-entries-report.csv          |
| `POST /reports/daily-entries/excel`     | Excel  | daily-entries-report.xlsx         |

**Response:** Streamed file download
- CSV: `Content-Type: text/csv`
- Excel: `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- `Content-Disposition: attachment; filename=<filename>`

**Notes:**
- Reports use `StreamingResponseBody` for memory-efficient exports of large datasets.
- Async request timeout is set to 10 minutes (`spring.mvc.async.request-timeout=600000`).

---

## 10. User Management

### GET `/users`

List users with optional filters.

**Access:** `SUPERADMIN`, `ADMIN`

**Query Parameters:**

| Parameter    | Type    | Default | Description                                     |
|--------------|---------|---------|-------------------------------------------------|
| `role`       | string  | -       | Filter by role (e.g. `DOCTOR`)                  |
| `isActive`   | boolean | -       | Filter by active status                          |
| `districtId` | long    | -       | Filter by district (ADMIN auto-scoped to own)    |
| `page`       | int     | `0`     | Page number (zero-based)                         |
| `size`       | int     | `15`    | Page size                                        |

**Response:** `200 OK` - [PageResponse](#pageresponse)\<UserResponse\>
```json
{
  "content": [
    {
      "id": 1,
      "username": "dr.sharma",
      "role": "DOCTOR",
      "firstName": "Amit",
      "lastName": "Sharma",
      "mobile": "9876543210",
      "email": "amit.sharma@nirogi.gov.in",
      "designationId": 2,
      "districtId": 1,
      "facilityId": 5,
      "facilityTypeId": 3,
      "isActive": true
    }
  ],
  "totalElements": 45,
  "totalPages": 3,
  "page": 0,
  "size": 15,
  "hasNext": true
}
```

---

### POST `/users`

Create a new user account. The system generates a username automatically.

**Access:** `SUPERADMIN`, `ADMIN`

**Request Body:**
```json
{
  "role": "DOCTOR",
  "firstName": "Amit",
  "lastName": "Sharma",
  "mobile": "9876543210",
  "email": "amit.sharma@nirogi.gov.in",
  "designationId": 2,
  "districtId": 1,
  "facilityId": 5,
  "facilityTypeId": 3
}
```

**Validation:**
- `mobile`: Must be a 10-digit number

**Response:** `200 OK` - `UserResponse` (includes generated `id` and `username`)

---

### PATCH `/users/{userId}/disable`

Deactivate a user account.

**Access:** `SUPERADMIN`, `ADMIN`

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `userId`  | long | User ID     |

**Response:** `200 OK` (empty body)

---

### PATCH `/users/{userId}/enable`

Reactivate a user account.

**Access:** `SUPERADMIN`, `ADMIN`

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `userId`  | long | User ID     |

**Response:** `200 OK` (empty body)

---

## 11. Master Data

### GET `/master-data`

Fetch all master data (designations, facility types, districts).

**Access:** Authenticated

**Response:** `200 OK`
```json
{
  "designations": [
    { "id": 1, "name": "Medical Officer" }
  ],
  "facilityTypes": [
    { "id": 1, "name": "CHC" }
  ],
  "districts": [
    { "id": 1, "name": "Ambala" }
  ]
}
```

---

### GET `/master-data/facilities/{districtId}`

Facilities in a specific district.

**Access:** Authenticated

**Path Parameters:**

| Parameter    | Type | Description |
|--------------|------|-------------|
| `districtId` | long | District ID |

**Response:** `200 OK`
```json
[
  { "id": 5, "name": "CHC Ambala City" }
]
```

---

### POST `/master-data/district`

Create a new district.

**Access:** `SUPERADMIN`, `ADMIN`

**Request Body:**
```json
{
  "name": "Ambala"
}
```

**Response:** `200 OK` - `MasterDataItem` (id + name)

---

### POST `/master-data/facility-type`

Create a new facility type.

**Access:** `SUPERADMIN`, `ADMIN`

**Request Body:**
```json
{
  "name": "CHC",
  "code": "CHC"
}
```

**Response:** `200 OK` - `MasterDataItem`

---

### POST `/master-data/designation`

Create a new designation.

**Access:** `SUPERADMIN`, `ADMIN`

**Request Body:**
```json
{
  "name": "Medical Officer",
  "description": "Primary health care physician"
}
```

**Response:** `200 OK` - `MasterDataItem`

---

### POST `/master-data/facility`

Create a new facility.

**Access:** `SUPERADMIN`, `ADMIN`

**Request Body:**
```json
{
  "name": "CHC Ambala City",
  "districtId": 1,
  "facilityTypeId": 3
}
```

**Response:** `200 OK` - `MasterDataItem`

---

### POST `/master-data/import/districts`

Bulk import districts from a CSV file.

**Access:** `SUPERADMIN`, `ADMIN`

**Content-Type:** `multipart/form-data`

| Field  | Type | Description   |
|--------|------|---------------|
| `file` | file | CSV file      |

**Response:** `200 OK`
```json
{
  "totalRecords": 22,
  "successCount": 22,
  "failedCount": 0,
  "errors": []
}
```

---

### POST `/master-data/import/facilities`

Bulk import facilities from a CSV file.

**Access:** `SUPERADMIN`, `ADMIN`

**Content-Type:** `multipart/form-data`

| Field  | Type | Description   |
|--------|------|---------------|
| `file` | file | CSV file      |

**Response:** `200 OK` - `ImportResult` (same shape as above)

---

## 12. Eligibility

### POST `/eligibility/scheme`

Create a new eligibility scheme definition.

**Access:** Authenticated

**Request Body:**
```json
{
  "schemeCode": "NIROGI_GOLD",
  "schemeName": "Nirogi Gold",
  "minAge": 0,
  "maxAge": 120,
  "incomeLimit": 180000.0,
  "incomeBased": true
}
```

**Response:** `200 OK`
```json
{
  "id": 1,
  "schemeCode": "NIROGI_GOLD",
  "schemeName": "Nirogi Gold",
  "minAge": 0,
  "maxAge": 120,
  "incomeLimit": 180000.0,
  "incomeBased": true,
  "status": "ACTIVE"
}
```

---

### GET `/eligibility/scheme/active`

List all active eligibility schemes.

**Access:** Authenticated

**Response:** `200 OK` - Array of `EligibilitySchemeResponse`

---

### GET `/eligibility/check/{memberId}`

Check a beneficiary's eligibility against active schemes.

**Access:** Authenticated

**Path Parameters:**

| Parameter  | Type   | Description            |
|------------|--------|------------------------|
| `memberId` | string | Beneficiary member ID  |

**Response:** `200 OK`
```json
{
  "memberId": "MEM001",
  "eligible": true,
  "eligibleScheme": "NIROGI_GOLD",
  "income": 150000.0,
  "age": 41,
  "reason": "Meets income and age criteria"
}
```

---

## 13. Common Models

### PageResponse

Generic paginated response envelope used across all paged endpoints.

```json
{
  "content": [],
  "totalElements": 150,
  "totalPages": 8,
  "page": 0,
  "size": 20,
  "hasNext": true,
  "cursor": "string (only for keyset pagination)"
}
```

| Field           | Type    | Description                                                     |
|-----------------|---------|-----------------------------------------------------------------|
| `content`       | array   | Page of results                                                  |
| `totalElements` | long    | Total matching records (-1 for keyset pagination)                |
| `totalPages`    | int     | Total pages (-1 for keyset pagination)                           |
| `page`          | int     | Current page number (zero-based)                                 |
| `size`          | int     | Page size                                                        |
| `hasNext`       | boolean | Whether more pages exist                                         |
| `cursor`        | string  | Opaque cursor for next page (keyset pagination only; null otherwise) |

---

## 14. Error Handling

All errors return a consistent `ApiError` body.

```json
{
  "timestamp": "2026-11-17T10:30:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "memberId is required",
  "path": "/screening/create",
  "traceId": "abc123-def456",
  "fieldErrors": [
    {
      "field": "memberId",
      "message": "must not be blank",
      "rejectedValue": null
    }
  ]
}
```

| Field         | Type   | Description                                                |
|---------------|--------|------------------------------------------------------------|
| `timestamp`   | string | ISO-8601 server timestamp                                   |
| `status`      | int    | HTTP status code                                             |
| `error`       | string | HTTP reason phrase                                           |
| `message`     | string | Human-readable error (never a raw stack trace)               |
| `path`        | string | Request path                                                 |
| `traceId`     | string | Correlation ID for log lookup                                |
| `fieldErrors` | array  | Per-field validation failures (present only for 400 errors)  |

### Standard HTTP Status Codes

| Code | Meaning                                               |
|------|-------------------------------------------------------|
| 200  | Success                                                |
| 400  | Validation error (check `fieldErrors`)                 |
| 401  | Not authenticated (missing or expired JWT)             |
| 403  | Forbidden (insufficient role)                          |
| 404  | Resource not found                                     |
| 500  | Internal server error                                  |

---

## 15. Enumerations

### UserRole
| Value           | Description                              |
|-----------------|------------------------------------------|
| `SUPERADMIN`    | Full system access, statewide scope      |
| `ADMIN`         | Administrative access, statewide scope   |
| `DOCTOR`        | Clinical user, facility-scoped           |
| `NODAL_OFFICER` | District coordinator, district-scoped    |

### ScreeningCategory
| Value  | Age Group        |
|--------|------------------|
| `CAT1` | 0-6 months       |
| `CAT2` | 6 months-8 years |
| `CAT3` | 8-18 years       |
| `CAT4` | 18-40 years      |
| `CAT5` | 40-60 years      |
| `CAT6` | Above 60 years   |

### ScreeningStatus
| Value               | Description                                   |
|---------------------|-----------------------------------------------|
| `PENDING`           | Screening created, awaiting clinical data      |
| `PENDING_LAB`       | Awaiting lab results                           |
| `PARTIAL_COMPLETED` | Some lab results received                      |
| `COMPLETED`         | Fully completed                                |
| `REFERRED`          | Referred to specialist/higher facility         |

### LabOrderStatus
| Value               | Description                              |
|---------------------|------------------------------------------|
| `ORDERED`           | Lab order placed, tests pending          |
| `PARTIAL_COMPLETED` | Some test results submitted              |
| `COMPLETED`         | All test results submitted               |
| `CANCELLED`         | Lab order cancelled                      |

### LabTestStatus
| Value       | Description               |
|-------------|---------------------------|
| `PENDING`   | Awaiting result            |
| `COMPLETED` | Result submitted           |
| `REJECTED`  | Result rejected/invalid    |

### PendingLabWindow
| Value     | Description                            |
|-----------|----------------------------------------|
| `WEEK`    | Last 7 days                            |
| `MONTH`   | Last 30 days                           |
| `YEAR`    | Last 365 days                          |
| `OVERALL` | All time                               |

### IncomeBand
| Value              | Description                     |
|--------------------|---------------------------------|
| `UPTO_1_8L`        | Income up to Rs. 1.8 lakh       |
| `ABOVE_1_8_TO_3L`  | Income Rs. 1.8-3 lakh           |
| `ABOVE_3L`         | Income above Rs. 3 lakh         |
| `OVERALL`          | All income bands combined       |
