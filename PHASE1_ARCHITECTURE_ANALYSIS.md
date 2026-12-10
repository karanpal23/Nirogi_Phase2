# Nirogi 2026 — Phase 1 Architecture Analysis

**Prepared as:** Principal Full Stack Architect / Senior Performance Engineer review
**Date:** 2026-05-20
**Scope:** Read-only analysis. No code changed. This document is the gate for Phase 2.

---

## 1. Current Architecture

### 1.1 Repository layout
The workspace holds two independent projects side by side:

| Project | Path | Type |
|---|---|---|
| Backend | `Nirogi2026/` | Spring Boot 2.7.18, Java 8, **WAR** packaging (deploys to external Tomcat) |
| Frontend | `Codex_nirogi_angular/` | Angular (standalone components, latest), TypeScript, RxJS |

### 1.2 Backend stack (from `pom.xml`)
- Spring Boot **2.7.18**, Java **1.8**, packaged as **WAR** with `provided` Tomcat.
- `spring-boot-starter-web`, `-data-jpa`, `-data-jdbc`, `-security`.
- MySQL (`mysql-connector-j`), Hibernate, dialect `MySQL8Dialect`, `ddl-auto=update`.
- JWT via **jjwt 0.9.1** (legacy line), Apache POI 5.2.5 (Excel), OpenCSV 5.8, springdoc-openapi-ui 1.7.0 (Swagger), Lombok.
- Active profile `local` → `jdbc:mysql://localhost:3306/nirogi`, root/root.

### 1.3 Backend module map (package = bounded context)
```
com.example.nirogi
├── auth          login / JWT / sessions / security
├── user          user CRUD, roles, status
├── masterdata    district, facility, facilityType, designation (+ CSV import)
├── beneficiary   ingestion (sync), snapshot, search   ← the 2-crore table lives here
├── screening     screening record + lab workflow/orders/tests
├── screeningdata category-specific clinical data (cat1–cat6 + indicators)
├── eligibility   scheme definitions + rule engine
└── reports       CSV / Excel exports (beneficiary + cumulative)
```

### 1.4 Entities discovered (JPA `@Entity`)
`User`, `UserSession`, `EligibilityScheme`, `Beneficiary`, `BeneficiarySnapshot`, `BeneficiarySyncLog`, `UploadBatch`, `Designation`, `District`, `Facility`, `FacilityType`, `ScreeningRecord`, `ScreeningLabOrder`, `ScreeningLabTest`, `LabWorkflow`, `ScreeningCat1…ScreeningCat6`, `ScreeningClinicalIndicator`.

`Beneficiary` (the large table) is indexed on `memberId` (unique) and `pppId` only.

### 1.5 API surface (controllers)
| Base path | Endpoints | Notes |
|---|---|---|
| `/auth` | `POST /login`, `POST /logout`, `GET /me` | `@CrossOrigin("*")`, JWT issue/validate |
| `/users` | `POST /`, `PATCH /{id}/disable` | admin user mgmt |
| `/master-data` | `POST /district|facility-type|designation|facility`, CSV import, `GET /`, `GET /facilities/{districtId}` | |
| `/beneficiary` | `POST /sync` (ingestion), `POST /search` | search returns full entity lists |
| `/screening` | `POST /create`, `POST /lab-result` | |
| `/lab` | `POST /order`, `GET /tests/{referenceId}`, `POST /results` | |
| `/screening-data` | `POST /save`, `GET /{referenceId}` | |
| `/eligibility` | `POST /scheme`, `GET /scheme/active`, `GET /check/{memberId}` | rule engine |
| `/reports` | `POST /beneficiary/{csv,excel}`, `POST /cumulative/{csv,excel}` | in-memory byte[] |
| **`/dashboard`** | **none** | **frontend expects `GET /dashboard/summary` — does not exist** |

### 1.6 Authentication flow
JWT, **stateless** session policy. `SecurityConfig extends WebSecurityConfigurerAdapter` (deprecated in Boot 2.7), `@EnableGlobalMethodSecurity(prePostEnabled=true)`, BCrypt password encoder. `JwtFilter` runs before `UsernamePasswordAuthenticationFilter`. Public paths: `/auth/login` + swagger. A server-side `UserSession` entity + `SessionService` track sessions (so it is JWT *with* a session ledger, supporting revocation/logout). `SuperAdminInitializer` seeds the first SUPERADMIN. Roles seen: `SUPERADMIN, ADMIN, DOCTOR, NODAL_OFFICER`. Cookie-based token transport (`CookieProperties`, `CookieName`).

### 1.7 Data flow
1. **Ingestion:** external/mobile → `POST /beneficiary/sync` → `UploadBatch` + `BeneficiarySyncLog` + `BeneficiarySnapshot` (the bulk 2-crore load path).
2. **Screening:** `POST /screening/create` → `ScreeningRecord`; clinical detail via `/screening-data/save` → `ScreeningCat1–6` + `ScreeningClinicalIndicator`; labs via `/lab/*` → `ScreeningLabOrder`, `ScreeningLabTest`, `LabWorkflow`.
3. **Eligibility:** `EligibilityRuleEngine` evaluates `EligibilityScheme` rules per member.
4. **Reporting:** `/reports/*` builds CSV/Excel from filtered beneficiary/cumulative data.
5. **Dashboard:** frontend requests aggregates — **no backend exists**, so it silently shows zeros.

### 1.8 Frontend architecture (Angular)
Well-structured standalone-component app:
- **Bootstrap:** `bootstrapApplication` + `appConfig` with `provideRouter`, `provideHttpClient(withInterceptors([credentials, error]))`, async animations, zone event coalescing.
- **Routing:** fully **lazy-loaded** (`loadComponent`), `authGuard` + `roleGuard`/`roleChildGuard`, role metadata per route. Default redirect → `dashboard`.
- **Core:** `auth` (service+guards), `http` (api-url, credentials & error interceptors), `services` (dashboard, beneficiary, screening, lab-workflow, reports, users, master-data, notification), `models`, `navigation`, `utils`.
- **Features:** auth/login, dashboard, beneficiary-search, screening-workflow (+ cat1–6 forms), screening-data editor, lab-workflow, reports, users, facilities, master-data, layout/app-shell.
- **Shared UI:** metric-card, simple-bar-chart, skeleton, status-chip, page-header, lifecycle-tracker.
- **Good patterns already present:** lazy loading, route-level role splitting, HTTP interceptors, `shareReplay` caching/dedup in `DashboardService`, skeleton loaders, dedicated models.

### 1.9 Existing design patterns
Service / ServiceImpl interface split, DTO + mapper layers, validator classes (`UserValidator`, `EligibilitySchemeValidator`, `ScreeningEligibilityValidator`), util/generators (code/username/password/referenceId), a `BaseMasterEntity` superclass for master data, a Specification builder for reports, and a rule-engine pattern for eligibility. The codebase is reasonably clean and consistent.

---

## 2. Missing Components

### 2.1 Critical (block stated goals)
1. **Dashboard backend — entirely absent.** Frontend calls `GET /dashboard/summary` and expects `DashboardSummary { totalScreenings, pendingLabReports, completedReports, referrals, categoryCounts{CAT1..6}, districtWiseScreenings[], diseaseStats[], doctorProductivity[], generatedAt }`. There is no controller, service, aggregation table, materialized view, or projection. The dashboard currently renders zeros via the `catchError → EMPTY_SUMMARY` fallback. **This is the single largest gap and the core of your performance brief.**
2. **Pagination — none anywhere.** No `Pageable`, no keyset/cursor, no `Page<>` return types in any repository or controller. Search and list endpoints return unbounded `List<>`.
3. **Global exception handling — none.** No `@ControllerAdvice` / `@RestControllerAdvice`. Errors leak raw stack traces / inconsistent shapes; the Angular `error.interceptor` has no contract to rely on.

### 2.2 Important
4. **Bean validation is effectively off.** `spring-boot-starter-validation` is not a dependency (Boot ≥ 2.3 no longer pulls Hibernate Validator transitively), so `@Valid`/`@NotNull` on DTOs are likely not enforced.
5. **Caching / scheduling absent.** No `@EnableCaching`, `@Cacheable`, `@EnableScheduling`, or `@Scheduled`. No Redis. No scheduled summary/aggregation jobs — required for the "scheduled summary jobs / batch aggregation" dashboard strategy.
6. **`UserRoleHistoryRepository` / `UserStatusHistoryRepository` are empty stubs** (plain empty interfaces, no entity, not `JpaRepository`). Role/status auditing is declared but not implemented.
7. **No DB migration tool** (Flyway/Liquibase). Schema is driven by `ddl-auto=update`, which is unsafe for production and for a 2-crore table.
8. **No Spring Boot Actuator** — no health/metrics/observability endpoints for the performance targets.

### 2.3 To confirm in Phase 2 (not yet read end-to-end)
- Whether `notification.service` (frontend) needs any backend or is client-only toast.
- WebSocket: not present anywhere; the brief says "only if required" — current flows look request/response, so likely **not** required.
- Exact CORS bean (only `@CrossOrigin("*")` on `AuthController` was seen; a global `CorsConfigurationSource` was not).

---

## 3. Risk Areas

### 3.1 Performance — high severity on the 2-crore (`beneficiary`) table
- **`BeneficiarySearchRepository` returns full `List<Beneficiary>` (≈ `SELECT *`)** with no pagination. A broad filter could materialize millions of rows into the JVM heap → OOM and multi-second responses.
- **Leading-wildcard search:** `LOWER(b.firstName) LIKE LOWER(CONCAT('%', :firstName, '%'))` cannot use any index → **full table scan** on every name search.
- **Unindexed filter columns:** searches filter on `district`, `mobileNo`, `firstName` but only `memberId` and `pppId` are indexed. `district` is also stored as a free-text string, not an FK to the `District` master.
- **Reports load everything into memory:** `ExcelReportExporter` uses `XSSFWorkbook` + `ByteArrayOutputStream`, `CsvReportExporter` uses `ByteArrayOutputStream`, and controllers return `ByteArrayResource(byte[])`. On 2 crore rows this **will OOM**, and `.xlsx` (XSSF) has a hard ceiling of **1,048,576 rows/sheet**. Needs streaming (`StreamingResponseBody`) + SXSSF/streamed CSV + cursor/`Stream<>` reads.
- **`findAll()` used in `UserServiceImpl` and `MasterDataServiceImpl`** — acceptable for small master tables, must never be allowed near beneficiary/screening.

### 3.2 Architectural / correctness
- **`ddl-auto=update` on a 20M+ row table** can trigger blocking `ALTER`s and offers no rollback. High risk.
- **No transaction-boundary guarantees stated** for the bulk `/beneficiary/sync` path (batch insert sizing, `rewriteBatchedStatements`, flush/clear) — needs review for throughput and memory during ingestion.
- **JWT + session ledger** is fine, but token revocation correctness depends on `SessionService` hitting the DB on every request (`/me`, filter). If `JwtFilter` queries `UserSession` per request with no cache, that is a hot path at scale.

### 3.3 Security / operational
- **`@CrossOrigin("*")`** combined with cookie-based auth is contradictory (`*` origin cannot be used with credentials) and is a CSRF/Origin risk; CSRF is disabled. Needs an explicit, allow-listed `CorsConfigurationSource`.
- **Deprecated `WebSecurityConfigurerAdapter`** — works on 2.7 but on borrowed time; component-based `SecurityFilterChain` is the forward path.
- **DB credentials (`root/root`) in `application-local.properties`**, and `createDatabaseIfNotExist=true` — fine locally, must be externalized for prod.
- **jjwt 0.9.1** is an old line with a heavier/legacy API; worth planning a bump to 0.11+/0.12 during hardening.

### 3.4 Frontend
- Generally healthy. Watch for: large arrays held in component state for beneficiary search/reports (no virtual scroll/infinite scroll confirmed yet), and multiple manual subscriptions vs. `async` pipe — to be verified per page in Phase 2.

---

## 4. Implementation Plan (suggested order for Phase 2)

Ordered by impact and dependency. Each item will follow your delivery format (Problem → Approach → Files Changed → Code → Performance Impact → Rollback) and **extend**, not replace, existing code.

**Step 0 — Foundations (enables everything else, low risk)**
- Add `@RestControllerAdvice` global exception handler with a stable error DTO the Angular `error.interceptor` can consume.
- Add `spring-boot-starter-validation`; wire `@Valid` on existing DTOs (no DTO rewrites).
- Add HikariCP pool tuning + `spring.jpa.open-in-view=false` + response compression + read-only transactions on read paths.
- Add Actuator (health/metrics) for the performance targets.

**Step 1 — Dashboard read model (the headline feature)**
- Introduce `dashboard_summary` aggregation table(s) + projection/DTO query layer.
- Add `GET /dashboard/summary` (returns `{count, trend, lastUpdated}`-style aggregates only — never rows) matching the frontend `DashboardSummary` contract.
- Populate via a `@Scheduled` batch aggregation job (and/or incremental update on sync), so the dashboard reads pre-computed rows → `< 2s` with no scan of the 2-crore table.
- Optional Redis cache + `@Cacheable` on the summary endpoint.

**Step 2 — Beneficiary search at scale**
- Add **keyset/cursor pagination** (`GET /records?cursor=`) returning **DTO projections**, not entities.
- Replace leading-wildcard name search with index-friendly prefix search; add composite indexes (`district`, `mobileNo`, `firstName` prefix) and consider a generated normalized search column.
- Read-only transactions; cap page size.

**Step 3 — Streaming reports**
- Convert `/reports/*` to `StreamingResponseBody`; CSV streamed row-by-row; Excel via **SXSSF** with row windowing; source rows via a JDBC/`Stream<>` cursor with `fetchSize`. Removes the OOM and the 1.05M-row ceiling.

**Step 4 — Ingestion hardening**
- Batch insert tuning for `/beneficiary/sync` (`rewriteBatchedStatements=true`, batch size, periodic flush/clear), explicit transaction boundaries, idempotency on `memberId`.

**Step 5 — Hardening & cleanup**
- Explicit allow-listed CORS bean; migrate `WebSecurityConfigurerAdapter` → `SecurityFilterChain`; externalize secrets.
- Introduce Flyway and move off `ddl-auto=update` for non-local profiles.
- Implement or remove the `UserRoleHistory`/`UserStatusHistory` stubs.
- Frontend: confirm virtual scroll / infinite scroll on beneficiary & reports lists, OnPush + signals where useful, `async` pipe over manual subscriptions.

---

## 5. What I still need before Phase 2 code
1. **Confirmation of priority** — proceed top-down (Step 0 → 1 …) or jump straight to the Dashboard (Step 1)?
2. **Database engine specifics** — MySQL 8 confirmed? (materialized views aren't native to MySQL, so the plan uses summary tables + scheduled jobs; if you're actually on PostgreSQL we'd use true materialized views).
3. **Redis availability** — is a Redis instance available, or should caching stay in-process for now?
4. **Deployment** — external Tomcat (WAR) confirmed; any constraint on adding Actuator/scheduling?
5. **Expected dashboard freshness** — is a 1–5 min lag on summary numbers acceptable (enables pre-aggregation), or must it be real-time?

No code will be written until you confirm. Once you do, I'll deliver Phase 2 items one at a time in the required format.
