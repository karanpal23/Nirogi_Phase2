# NIROGI Haryana - Architecture Overview

## System Overview

NIROGI (Non-communicable disease Initiative for Research, Observation and Governance Innovation) is a health screening management platform for the Government of Haryana. It manages the end-to-end workflow of beneficiary screening across all districts, from registration through clinical examination, lab testing, and report generation.

## Tech Stack

| Layer        | Technology                                                     |
|--------------|----------------------------------------------------------------|
| Frontend     | Angular 19 (standalone components, signals, OnPush change detection) |
| Backend      | Spring Boot 2.7+ (Java 8), Spring Security, Spring Data JPA   |
| Database     | MySQL 8                                                        |
| Auth         | Stateless JWT (HttpOnly cookie), BCrypt password hashing       |
| Build        | Maven (backend WAR), Angular CLI (frontend)                    |
| API Docs     | SpringDoc OpenAPI 3 (Swagger UI at `/swagger-ui.html`)        |

## Project Structure

```
Nirogi_Java8_2026/
  Nirogi2026/                     # Spring Boot backend
    src/main/java/com/example/nirogi/
      auth/                       # Authentication (login, JWT, security config)
        controller/
        dto/
        security/                 # SecurityConfig, JwtFilter, JwtUtil
        service/
        util/                     # SecurityUtil (extracts user from SecurityContext)
      beneficiary/                # PPP beneficiary data management
        controller/
        dto/
        entity/
        repository/
        service/
      dashboard/                  # Aggregated dashboard statistics
        controller/
        dto/
        event/                    # DashboardChangedEvent (cache invalidation)
        repository/               # DashboardRepository (native queries), DashboardProjections
        service/                  # DashboardService, DashboardAggregator
      eligibility/                # Scheme eligibility rules
        controller/
        dto/
        entity/
        repository/
        service/
      masterdata/                 # Districts, facilities, designations, facility types
        controller/
        dto/
        entity/
        repository/
        service/
      reports/                    # Streaming CSV/Excel report exports
        controller/
        dto/
        service/
      screening/                  # Core screening workflow
        controller/               # ScreeningController, LabWorkflowController
        dto/
        entity/
        enums/
        repository/
        service/
      screeningdata/              # Clinical form data (per-category JSON sections)
        controller/
        dto/
        entity/
        repository/
        service/
      user/                       # User account management
        controller/
        dto/
        entity/
        enums/
        repository/
        service/
      common/                     # Shared classes
        dto/                      # ApiError, PageResponseDTO
    src/main/resources/
      application.properties      # Shared configuration
      application-dev.properties  # Development profile
      application-stg.properties  # Staging profile
      application-prod.properties # Production profile
      application-local.properties# Local development

  Codex_nirogi_angular/           # Angular 19 frontend
    src/app/
      core/
        auth/                     # AuthService, AuthGuard
        http/                     # ErrorInterceptor
        models/                   # nirogi.models.ts (all TypeScript interfaces)
        services/                 # API service layer
      features/
        dashboard/                # Admin dashboard (map, charts, stats)
        layout/                   # AppShell (sidebar, header)
        screening/                # Screening workflow + category forms (CAT1-CAT6)
        ...
```

## Authentication Flow

```
Client                       Server
  |                            |
  |-- POST /auth/login ------->|
  |   {username, password}     |
  |                            |-- Validate credentials (BCrypt)
  |                            |-- Generate JWT
  |<-- 200 + Set-Cookie -------|
  |   NIROGI_JWT=<token>       |
  |   (HttpOnly, path=/)       |
  |                            |
  |-- GET /auth/me ----------->|
  |   Cookie: NIROGI_JWT=...   |
  |                            |-- JwtFilter extracts & validates token
  |                            |-- Sets SecurityContext
  |<-- 200 AuthResponseDTO ----|
```

- **JwtFilter** runs before `UsernamePasswordAuthenticationFilter` on every request
- Cookie `Secure` flag is controlled by `app.cookie.secure` (false for HTTP dev, true for HTTPS prod)
- On 401/403, the Angular error interceptor redirects to `/login`

## Role-Based Access Control

Access is enforced at two levels:

1. **SecurityConfig**: Public endpoints (`/auth/login`, Swagger, actuator, static assets) are permit-all; everything else requires authentication.
2. **@PreAuthorize annotations**: Per-controller/method role checks.

| Role           | Scope         | Access                                                    |
|----------------|---------------|-----------------------------------------------------------|
| SUPERADMIN     | Statewide     | Full access to all features                               |
| ADMIN          | Statewide     | User management, master data, all reports, dashboard      |
| DOCTOR         | Own facility  | Screening, lab orders, beneficiary-group reports, dashboard|
| NODAL_OFFICER  | Own district  | Dashboard, reports, beneficiary search/export             |

## Dashboard Aggregation Pattern

The dashboard uses a layered aggregation pattern for performance:

```
DashboardRepository          DashboardAggregator          DashboardService          Controller
  (native SQL queries)    -->  (single read-only TX,   -->  (caching layer,      -->  (role-scoped)
                               assembles DTO)               30s TTL + event
                                                            invalidation)
```

1. **DashboardRepository**: Spring Data closed projection interfaces for type-safe native query results.
2. **DashboardAggregator**: `@Transactional(readOnly=true)` — runs all queries in a single transaction and assembles the `DashboardSummaryDTO`.
3. **DashboardService**: Caches results (configurable TTL, default 30s). `DashboardChangedEvent` invalidates immediately on screening/lab writes.
4. **DashboardController**: Resolves caller role/scope via `SecurityUtil`, delegates to service.

## Screening Workflow

```
                    +-----------+
                    |  PENDING  |
                    +-----+-----+
                          |
                  create-with-data or
                  save screening data
                          |
                    +-----v-----+
           +------->| PENDING_LAB|<------+
           |        +-----+-----+       |
           |              |              |
           |     lab results submitted   |
           |              |              |
           |   +----------v----------+  |
           |   | PARTIAL_COMPLETED   |--+
           |   +----------+----------+
           |              |
           |      all results in
           |              |
           |        +-----v-----+
           +------->| COMPLETED |
                    +-----------+
                          |
                    (if referred)
                    +-----v-----+
                    |  REFERRED |
                    +-----------+
```

## Report Export Architecture

Reports use `StreamingResponseBody` to avoid loading entire result sets into memory:

- The controller resolves role-based scoping eagerly (before the stream starts) so invalid requests get a clean 403.
- The streaming body writes directly to the HTTP output stream, row by row.
- Both CSV and Excel formats are supported for each of the 9 report types.
- Async request timeout is 10 minutes for large exports.

## Beneficiary Data Pipeline

The beneficiary table holds 2+ crore (20+ million) rows, requiring specialized access patterns:

- **Search**: Classic page/size pagination via `POST /beneficiary/search`
- **Browse**: Keyset (cursor) pagination via `GET /beneficiary/records` — avoids expensive COUNT queries
- **Sync**: Bulk ingestion via `POST /beneficiary/sync` with JDBC batching (batch size 50, chunk size 500)
- **Export**: Streamed CSV via `POST /beneficiary/export/family-list/csv`

## Configuration

Key application properties:

| Property                              | Default         | Description                                |
|---------------------------------------|-----------------|--------------------------------------------|
| `app.cookie.secure`                   | `false`         | Set `true` for HTTPS environments          |
| `app.cors.allowed-origins`            | `localhost:4200` | Comma-separated allowed CORS origins       |
| `dashboard.summary.cache-ttl-seconds` | `30`            | Dashboard cache TTL                        |
| `dashboard.summary.top-n`             | `20`            | Max rows in top-N district/doctor lists    |
| `beneficiary.sync.max-batch-size`     | `5000`          | Max records per sync request               |
| `beneficiary.sync.chunk-size`         | `500`           | JDBC batch chunk size                      |
| `spring.mvc.async.request-timeout`    | `600000`        | 10-minute timeout for streaming exports    |

## Database

- MySQL 8 with `MySQL8Dialect`
- HikariCP connection pool (20 max connections, 5 minimum idle)
- Hibernate batch tuning enabled for bulk operations
- Schema managed by Hibernate `ddl-auto=update` (dev), with Flyway migration support prepared but disabled
- Rewritten batched statements enabled (`rewriteBatchedStatements=true`)

## Observability

- Spring Boot Actuator endpoints: `/actuator/health`, `/actuator/info`, `/actuator/metrics`
- Health probes enabled for container orchestration
- Correlation `traceId` in error responses for log lookup
- JSON serialization uses ISO-8601 dates, null-excluded properties
