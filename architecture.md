# Architecture

## Repository layout

Two independent projects side by side in one git repo:

```
Nirogi_Java8_2026/
├── Codex_nirogi_angular/   Frontend — Angular 20, standalone components
├── Nirogi2026/             Backend — Spring Boot 2.7.18, Java 8, WAR
├── PHASE1_ARCHITECTURE_ANALYSIS.md   Original gap analysis (2026-05-20), partially stale — see notes below
├── prd.md / architecture.md / rules.md / phases.md / color-theme.md / memory.md
```

## Backend (`Nirogi2026/`)

- Spring Boot **2.7.18**, Java **1.8**, packaged as **WAR** (external Tomcat).
- MySQL via `mysql-connector-j`, Hibernate, `ddl-auto=update`.
- JWT auth (`jjwt 0.9.1`) **with a server-side session ledger** (`UserSession` + `SessionService`)
  — so it's revocable, not pure stateless JWT. Cookie-based token transport.
- Package-per-bounded-context:

  ```
  com.example.nirogi
  ├── auth           login / JWT / sessions / security
  ├── user           user CRUD, roles, status
  ├── masterdata     district, facility, facilityType, designation (+ CSV import)
  ├── beneficiary    ingestion (sync), snapshot, search — the large beneficiary table lives here
  ├── screening      screening record + lab workflow/orders/tests
  ├── screeningdata  category-specific clinical data (cat1–cat6 + clinical indicators)
  ├── eligibility    scheme definitions + rule engine
  ├── reports        CSV / Excel exports
  └── dashboard      role-scoped aggregate summary (added after the original Phase 1 analysis)
  ```

- Auth principal: `AuthUserPrincipal { userId, username, role }`, resolved per-request in
  `JwtFilter` and available via `SecurityUtil.getCurrentUserId()` /
  `SecurityUtil.getCurrentUserRole()`. It does **not** carry `districtId` — controllers that need
  it look the user up via `UserRepository` (see Dashboard scoping below).

## Frontend (`Codex_nirogi_angular/`)

- Angular 20, standalone components, signals, `@if`/`@for` control-flow syntax, OnPush everywhere.
- Fully lazy-loaded routing (`loadComponent`), `authGuard` + `roleGuard`, role metadata per route.
- `core/` — `auth` (service + guards), `http` (api-url, credentials/error interceptors),
  `services/*` (one per domain), `models/nirogi.models.ts`, `navigation/nav-items.ts`.
- `features/*` — one folder per page/flow: auth, dashboard, beneficiary-search, screening
  (+ `category-forms/` for CAT1–CAT6), screening-data (edit flow), lab-workflow, reports, users,
  facilities, master-data, layout (app-shell).
- Theme: CSS custom properties in `src/styles.css` — see `color-theme.md`.
- **Important**: `nav-items.ts` role arrays and `app.routes.ts` role arrays must be updated
  together whenever a route's access changes — nothing enforces this automatically.

## Dashboard role scoping (added this engagement)

`GET /dashboard/summary` used to return the same org-wide numbers to everyone. It's now scoped:

- `SUPERADMIN` / `ADMIN` → unscoped, full aggregate.
- `NODAL_OFFICER` → scoped to their `districtId` (looked up via `UserRepository`, since the JWT
  principal doesn't carry it).
- `DOCTOR` → scoped to their own `userId` (as `doctorId` on `screening_record`).

Every repository query (`DashboardRepository`) takes nullable `districtId`/`doctorId` params:
`WHERE (:districtId IS NULL OR s.districtId = :districtId) AND (:doctorId IS NULL OR s.doctorId = :doctorId)`
— passing both `null` reproduces the old unscoped behavior.

The in-process cache (`DashboardServiceImpl`) is keyed by scope (`"ALL"`, `"D:<id>:DOC:<id>"`), not
a single global snapshot, so different roles don't see each other's cached numbers. A
`DashboardChangedEvent` clears the whole cache on any dashboard-affecting write.

## Screening category forms — shared-definition architecture

All six category components (`Cat1FormComponent` … `Cat6FormComponent`) are **structurally
identical, hand-duplicated files** — same template, same CSS, same logic — differing only in which
`CATEGORY_FORM_DEFINITIONS.CATx` entry they bind to. This is intentional (see `rules.md`): there is
no shared base component, so **any change to form behavior must be applied to all 6 `.ts`, all 6
`.html`, and typically all 6 `.css` files identically.**

Single source of truth: `category-forms/category-form-fields.ts`
- `CATEGORY_FORM_DEFINITIONS` — per-category list of `{ sectionName, fields: string[] }`.
- `FIELD_CONFIG` — opts specific field names into richer rendering: `select` (single dropdown) or
  `multiselect` (the Diagnosis add-list pattern, with optional `statusField` / `pendingOptionField`
  / `pendingStatusField` companion controls that aren't listed in `fields` but are built
  automatically by `buildCategoryForm`).
- `buildCategoryForm` / `snapshotCategoryForm` / `patchCategoryForm` — generic FormGroup
  build/serialize/restore, driven entirely by the definitions above. `snapshotCategoryForm` strips
  the transient `pendingOptionField`/`pendingStatusField` scratch controls before saving.
- Payload buckets: each section's raw value is filed into one of
  `historySection | generalExamSection | systemicSection | mandatorySection | diagnosisSection | prescriptionSection`
  via `bucketForSection(sectionName)`, matched by keyword in the section name (`'history'`,
  `'general physical'`, `'mandatory'`, `'diagnosis'`, `'prescription'`, else `'systemic'`).

Each `CategoryFormPayload` section is serialized with `JSON.stringify` and sent to the backend as a
`String` column (`screening_record_data` tables store one JSON blob per section) — the backend does
**not** have typed columns per field, it re-parses these blobs where it needs structured data (see
`ClinicalIndicatorExtractor` below).

**One deliberate exception to "all six are identical":** `Cat2FormComponent` alone filters which
milestone section is visible based on the beneficiary's age (CAT2 spans 6–59 months across three
age-banded milestone brackets — showing all three at once made doctors pick manually). It exposes
an optional `setAgeInMonths(months: number | null)` method, called via duck-typing (not part of the
shared `CategoryFormComponent` contract, since no other category needs it) from both
`screening-workflow.page.ts` and `screening-data-editor.page.ts` right after the component is
created. Unknown age → all three brackets show (safe fallback, matches pre-change behavior).

## Known backend/frontend contract mismatch (found, not fixed)

`ClinicalIndicatorExtractor.extract(screening, mandatoryJson, diagnosisJson)` reads clinical flags
out of the raw section JSON. It was fixed once (diagnosis) but a twin bug remains:

- **Fixed**: it used to read a top-level `"diagnosis"` key that the frontend never sent (values are
  nested under the `"Diagnosis"` section name). Now reads `diagnosis.path("Diagnosis").path("Diagnosis")`
  correctly, maps each selected label to the `DiagnosisCode` enum, and sets all 9 boolean flags
  (`anemiaFlag` … `lowBirthWeightFlag`) plus a comma-joined `diagnosisCode`.
- **Still broken**: the same extractor reads `mandatory.get("hb")`, `.get("tlc")`, `.get("rbs")`,
  etc. as **top-level** keys on the mandatory-investigations JSON, but the frontend nests those
  under the section name too (e.g. `mandatorySection["Mandatory Investigations"]["Hb (in g/dl)"]`).
  This means `Hb`/`TLC`/`RBS`/`Serum cholesterol`/`Blood urea`/`Serum creatinine`/`TSH` on
  `ScreeningClinicalIndicator` are likely always `null`. Not fixed — flagged for a future session.

## Stale parts of `PHASE1_ARCHITECTURE_ANALYSIS.md`

That document (2026-05-20) predates the dashboard entirely — it lists "Dashboard backend — entirely
absent" as the #1 gap. That's no longer true (see above). Treat the rest of that document (missing
pagination, no global exception handling, no bean validation, no caching/scheduling infra, no DB
migrations) as still-accurate unless you've verified otherwise — those were not touched by this
engagement.
