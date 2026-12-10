# Success Stories Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a moderated Success Stories pipeline (Nodal Officer → Admin → public page) with a public home page at `/`.

**Architecture:** New `successstory` backend package (entity, DTO, repository, service, controller) following the existing service/serviceImpl pattern with Lombok entities and `PageResponseDTO`. Frontend adds a standalone `PublicHomePage` component at `/` (no auth) and a `SuccessStoriesPage` inside the authenticated shell. Routes restructured so `''` with `pathMatch: 'full'` loads the public page, while the authenticated shell uses a non-empty parent path segment to avoid collisions.

**Tech Stack:** Java 8 / Spring Boot 2.x / JPA / MySQL / Lombok (backend); Angular 19 standalone components / signals / lazy loading (frontend).

**Spec:** `docs/superpowers/specs/2026-12-09-success-stories-design.md`

## Global Constraints

- Java 8 source level — no `var`, no records, no text blocks.
- `javax.persistence` — not `jakarta.persistence`.
- Lombok `@Builder @Getter @Setter @NoArgsConstructor @AllArgsConstructor` on entities.
- `@RequiredArgsConstructor` for constructor injection in services/controllers.
- All REST controllers get the `/api/v1` prefix automatically via `WebMvcConfig`.
- Angular components are standalone (no NgModules).
- Images: JPG/PNG/WebP only, max 5 MB per file, stored on disk under `${app.upload-dir:uploads}/success-stories/`.
- Public endpoints: `/api/v1/public/**` — no JWT required.
- PII (father's name, mobile, PPP No) is never returned from public endpoints.

## Review Focus

1. **Empty treatment text with only whitespace** — submit should reject it; the 500-word limit counts actual words, not chars.
2. **Concurrent approval** — two admins approving the same PENDING story simultaneously should not create duplicate PUBLISHED entries; the second approve returns 409.
3. **Image path traversal** — a crafted filename in the image-serve endpoint must not escape the upload directory; validate that resolved path starts with the upload root.
4. **Resubmit of non-rejected story** — PUT to edit a story that is PUBLISHED or PENDING must return 409, not silently update.
5. **Oversized image upload** — a 10 MB file must be rejected with a clear 413/400 before the server buffers it fully; `spring.servlet.multipart.max-file-size` handles this.

---

### Task 1: Backend — Entity, Enum, Repository, Audit Log

**Files:**
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/enums/StoryStatus.java`
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/entity/SuccessStory.java`
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/entity/SuccessStoryAuditLog.java`
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/repository/SuccessStoryRepository.java`
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/repository/SuccessStoryAuditLogRepository.java`

**Interfaces:**
- Consumes: `User` entity (FK for `submittedBy`, `reviewedBy`), `District` entity (FK for `districtId`).
- Produces: `SuccessStory` entity with fields: `id`, `beneficiaryName`, `fatherName`, `age`, `ageUnit`, `mobile`, `pppNo`, `districtId`, `districtName`, `diagnosis`, `detectedAt`, `detectedBy`, `treatment`, `consentGiven`, `beforeImagePath`, `afterImagePath`, `status` (StoryStatus enum), `rejectionReason`, `submittedBy`, `submittedAt`, `reviewedBy`, `reviewedAt`, `publishedAt`, `updatedAt`, `resubmitted`. Repository methods: `findBySubmittedByOrderBySubmittedAtDesc(Long userId)`, `findByStatusOrderBySubmittedAtDesc(StoryStatus status, Pageable pageable)`, `findByStatusAndDistrictIdOrderByPublishedAtDesc(StoryStatus status, Long districtId, Pageable pageable)`, `countBySubmittedByAndSubmittedAtAfter(Long userId, LocalDateTime after)`, `findByIdAndStatus(Long id, StoryStatus status)`.

- [ ] **Step 1: Create `StoryStatus` enum**

```java
// StoryStatus.java
public enum StoryStatus { PENDING, PUBLISHED, REJECTED }
```

- [ ] **Step 2: Create `SuccessStory` entity**

JPA entity on table `success_stories` with `@Index` on `status`, `districtId`, `submittedBy`. All fields from the design spec's schema. `status` is `@Enumerated(EnumType.STRING)`. `treatment` is `@Column(columnDefinition = "TEXT")`. `rejectionReason` is `@Column(columnDefinition = "TEXT")`.

- [ ] **Step 3: Create `SuccessStoryAuditLog` entity**

JPA entity on table `success_story_audit_log` with fields: `id`, `storyId`, `action` (String), `performedBy`, `performedAt`, `details` (TEXT).

- [ ] **Step 4: Create `SuccessStoryRepository`**

Extends `JpaRepository<SuccessStory, Long>`. Add the query methods listed in Interfaces above.

- [ ] **Step 5: Create `SuccessStoryAuditLogRepository`**

Extends `JpaRepository<SuccessStoryAuditLog, Long>`. Add `findByStoryIdOrderByPerformedAtDesc(Long storyId)`.

- [ ] **Step 6: Verify the app starts and Hibernate creates the tables**

Run the Spring Boot app. Check MySQL for `success_stories` and `success_story_audit_log` tables.

- [ ] **Step 7: Commit**

```bash
git add Nirogi2026/src/main/java/com/example/nirogi/successstory/
git commit -m "feat(success-stories): add entity, enum, repository, and audit log"
```

---

### Task 2: Backend — DTOs and Mapper

**Files:**
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/dto/CreateSuccessStoryDTO.java`
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/dto/SuccessStoryResponseDTO.java`
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/dto/PublicSuccessStoryDTO.java`
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/dto/ReviewActionDTO.java`
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/dto/SuccessStoryListItemDTO.java`
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/dto/AuditLogEntryDTO.java`
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/mapper/SuccessStoryMapper.java`

**Interfaces:**
- Consumes: `SuccessStory` entity, `SuccessStoryAuditLog` entity from Task 1.
- Produces:
  - `CreateSuccessStoryDTO`: `beneficiaryName`, `fatherName`, `age`, `ageUnit`, `mobile`, `pppNo`, `diagnosis`, `detectedAt`, `detectedBy`, `treatment`, `consentGiven` — all with `@NotBlank`/`@NotNull` javax.validation annotations where required.
  - `SuccessStoryResponseDTO`: all fields including PII + audit log entries + `piiWarning` boolean.
  - `PublicSuccessStoryDTO`: `id`, `beneficiaryFirstName` (derived: first word of beneficiaryName), `age`, `ageUnit`, `districtName`, `diagnosis`, `detectedAt`, `treatment`, `beforeImageUrl`, `afterImageUrl`, `publishedAt`, `hasBothImages`.
  - `ReviewActionDTO`: `reason` (String, nullable — required only for reject).
  - `SuccessStoryListItemDTO`: `id`, `diagnosis`, `beneficiaryFirstName`, `age`, `ageUnit`, `detectedAt`, `districtName`, `status`, `submittedAt`, `publishedAt`, `rejectionReason`, `afterImageUrl`.
  - `AuditLogEntryDTO`: `action`, `performedByName`, `performedAt`, `details`.
  - `SuccessStoryMapper`: static methods `toPublicDTO(SuccessStory) -> PublicSuccessStoryDTO`, `toResponseDTO(SuccessStory, List<AuditLogEntryDTO>) -> SuccessStoryResponseDTO`, `toListItemDTO(SuccessStory) -> SuccessStoryListItemDTO`.

- [ ] **Step 1: Create `CreateSuccessStoryDTO`**

Lombok `@Data` class. Fields: `beneficiaryName` (`@NotBlank`), `fatherName` (`@NotBlank`), `age` (`@NotNull @Min(0)`), `ageUnit` (String, default "years"), `mobile` (`@NotBlank`), `pppNo` (`@NotBlank`), `diagnosis` (`@NotBlank`), `detectedAt` (`@NotBlank`), `detectedBy` (`@NotBlank`), `treatment` (`@NotBlank`), `consentGiven` (`@NotNull`).

- [ ] **Step 2: Create `PublicSuccessStoryDTO`**

Lombok `@Data @Builder` class. No PII fields. `beneficiaryFirstName` is derived by the mapper from the full name. `beforeImageUrl` and `afterImageUrl` are full relative API paths. `hasBothImages` boolean.

- [ ] **Step 3: Create `SuccessStoryResponseDTO`**

Lombok `@Data @Builder` class. All entity fields plus `List<AuditLogEntryDTO> auditLog` and `boolean piiWarning`.

- [ ] **Step 4: Create remaining DTOs**

`ReviewActionDTO` with `String reason`. `SuccessStoryListItemDTO` with compact fields. `AuditLogEntryDTO` with `action`, `performedByName`, `performedAt`, `details`.

- [ ] **Step 5: Create `SuccessStoryMapper`**

Static utility class. `toPublicDTO` extracts first name via `name.split("\\s+")[0]`. Builds image URLs as `/api/v1/public/success-stories/images/{storyId}/after` (and `/before` if present). `toResponseDTO` copies all fields and attaches audit log. `toListItemDTO` builds compact item.

- [ ] **Step 6: Commit**

```bash
git add Nirogi2026/src/main/java/com/example/nirogi/successstory/dto/ Nirogi2026/src/main/java/com/example/nirogi/successstory/mapper/
git commit -m "feat(success-stories): add DTOs and mapper"
```

---

### Task 3: Backend — Service Layer (submit, review, approve, reject, public list)

**Files:**
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/service/SuccessStoryService.java`
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/serviceImpl/SuccessStoryServiceImpl.java`
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/util/PiiDetector.java`

**Interfaces:**
- Consumes: `SuccessStoryRepository`, `SuccessStoryAuditLogRepository` from Task 1; DTOs and mapper from Task 2; `DistrictRepository`, `UserRepository` for name lookups.
- Produces: `SuccessStoryService` interface with methods:
  - `submitStory(CreateSuccessStoryDTO dto, Long userId, String beforeImagePath, String afterImagePath) -> SuccessStoryResponseDTO` — validates consent, once-per-day check, word count ≤ 500, creates entity with PENDING status, writes audit log entry.
  - `getMyStories(Long userId) -> List<SuccessStoryListItemDTO>`
  - `getStoryDetail(Long storyId, Long userId) -> SuccessStoryResponseDTO` — Nodal officer can only see own stories.
  - `getStoriesForReview(StoryStatus status, int page, int size) -> PageResponseDTO<SuccessStoryResponseDTO>`
  - `getStoryForReview(Long storyId) -> SuccessStoryResponseDTO` — includes PII warning via PiiDetector.
  - `approveStory(Long storyId, Long adminId) -> SuccessStoryResponseDTO` — sets PUBLISHED, publishedAt, reviewedBy, reviewedAt, audit log.
  - `rejectStory(Long storyId, Long adminId, String reason) -> SuccessStoryResponseDTO` — sets REJECTED, rejectionReason, audit log.
  - `resubmitStory(Long storyId, Long userId, CreateSuccessStoryDTO dto, String beforeImagePath, String afterImagePath) -> SuccessStoryResponseDTO` — only if REJECTED and own story, flips to PENDING, sets resubmitted=true, audit log.
  - `getPublishedStories(Long districtId, int page, int size) -> PageResponseDTO<PublicSuccessStoryDTO>`
  - `getPublishedStory(Long id) -> PublicSuccessStoryDTO`

- [ ] **Step 1: Create `PiiDetector` utility**

Static method `containsPii(String text) -> boolean`. Regex patterns: 10-digit Indian phone (`\b[6-9]\d{9}\b`), 12-digit Aadhaar-like (`\b\d{4}\s?\d{4}\s?\d{4}\b`), email (`\b[\w.+-]+@[\w-]+\.[\w.]+\b`).

- [ ] **Step 2: Create `SuccessStoryService` interface**

All method signatures listed above.

- [ ] **Step 3: Implement `SuccessStoryServiceImpl`**

`@Service @RequiredArgsConstructor @Transactional`. Inject repositories and `UserRepository` for name lookups in audit log entries.

Key logic:
- `submitStory`: check `consentGiven == true` or throw `BusinessException`; check `countBySubmittedByAndSubmittedAtAfter(userId, startOfDayIST)` < 1 or throw `BusinessException("You can submit only one story per day")`; validate word count of `treatment` ≤ 500; look up district name from user's districtId; build entity, save, write audit log with action "SUBMITTED".
- `approveStory`: find by id, verify status is PENDING, set PUBLISHED + timestamps, audit "APPROVED".
- `rejectStory`: find by id, verify PENDING, set REJECTED + reason, audit "REJECTED".
- `resubmitStory`: find by id, verify REJECTED and `submittedBy == userId`, update all fields from DTO, set PENDING, `resubmitted=true`, update image paths if provided, audit "RESUBMITTED".
- `getPublishedStories`: query by PUBLISHED status (optionally filtered by districtId), map through `SuccessStoryMapper.toPublicDTO`.

- [ ] **Step 4: Verify compilation**

Run `mvn compile` (or IDE build) to confirm no errors.

- [ ] **Step 5: Commit**

```bash
git add Nirogi2026/src/main/java/com/example/nirogi/successstory/service/ Nirogi2026/src/main/java/com/example/nirogi/successstory/serviceImpl/ Nirogi2026/src/main/java/com/example/nirogi/successstory/util/
git commit -m "feat(success-stories): add service layer with submit, review, and public query"
```

---

### Task 4: Backend — Controllers, Security Config, Image Serving

**Files:**
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/controller/PublicSuccessStoryController.java`
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/controller/SuccessStoryController.java`
- Create: `Nirogi2026/src/main/java/com/example/nirogi/successstory/config/UploadConfig.java`
- Modify: `Nirogi2026/src/main/java/com/example/nirogi/auth/security/SecurityConfig.java` — add `/api/v1/public/**` to permitAll.
- Modify: `Nirogi2026/src/main/java/com/example/nirogi/auth/security/JwtFilter.java` — add `/api/v1/public/` to shouldNotFilter.
- Modify: `Nirogi2026/src/main/resources/application.properties` — add upload dir and multipart config.

**Interfaces:**
- Consumes: `SuccessStoryService` from Task 3; `SecurityUtil` for current user; `DistrictRepository` for public districts endpoint.
- Produces:
  - `PublicSuccessStoryController` (`@RestController @RequestMapping("/public/success-stories")`):
    - `GET /` → `getPublishedStories(@RequestParam(required=false) Long districtId, @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="9") int size) -> PageResponseDTO<PublicSuccessStoryDTO>`
    - `GET /{id}` → `getPublishedStory(@PathVariable Long id) -> PublicSuccessStoryDTO`
    - `GET /images/{storyId}/{type}` → serves image file from disk (type = "before" or "after"). Validates path does not escape upload root.
  - `PublicDistrictController` or added method: `GET /public/districts` → `List<MasterDataItemDTO>` (id + name from District table).
  - `SuccessStoryController` (`@RestController @RequestMapping("/success-stories")`):
    - `POST /` → submit (multipart: `@RequestPart("story") CreateSuccessStoryDTO`, `@RequestPart("afterImage") MultipartFile`, `@RequestPart(value="beforeImage", required=false) MultipartFile`). Saves images to disk, calls service.
    - `GET /my` → `@PreAuthorize("hasRole('NODAL_OFFICER')") List<SuccessStoryListItemDTO>`
    - `GET /{id}` → `@PreAuthorize("hasRole('NODAL_OFFICER')") SuccessStoryResponseDTO` (own story only).
    - `PUT /{id}` → `@PreAuthorize("hasRole('NODAL_OFFICER')") SuccessStoryResponseDTO` (resubmit, multipart).
    - `GET /review` → `@PreAuthorize("hasRole('ADMIN')") PageResponseDTO<SuccessStoryResponseDTO>`
    - `GET /review/{id}` → `@PreAuthorize("hasRole('ADMIN')") SuccessStoryResponseDTO`
    - `PUT /review/{id}/approve` → `@PreAuthorize("hasRole('ADMIN')") SuccessStoryResponseDTO`
    - `PUT /review/{id}/reject` → `@PreAuthorize("hasRole('ADMIN')") SuccessStoryResponseDTO`

- [ ] **Step 1: Add config properties to `application.properties`**

```properties
# Success Stories image uploads
app.upload-dir=uploads
spring.servlet.multipart.max-file-size=5MB
spring.servlet.multipart.max-request-size=15MB
```

- [ ] **Step 2: Create `UploadConfig`**

`@Configuration` class that reads `@Value("${app.upload-dir:uploads}")` and exposes it as a bean or via a utility. Also adds a `WebMvcConfigurer` resource handler: `addResourceHandlers` mapping `/api/v1/public/success-stories/images/**` to `file:{uploadDir}/success-stories/`. On startup, create the directory if absent.

- [ ] **Step 3: Update `SecurityConfig` — add public endpoints to permitAll**

Add `"/api/v1/public/**"` to the `antMatchers(...).permitAll()` list.

- [ ] **Step 4: Update `JwtFilter.shouldNotFilter` — skip public API paths**

Add `|| path.startsWith("/api/v1/public/")` to the shouldNotFilter condition.

- [ ] **Step 5: Create `PublicSuccessStoryController`**

`@RestController @RequestMapping("/public/success-stories") @RequiredArgsConstructor`. Three endpoints as specified. The image endpoint uses `Resource` from Spring and returns `ResponseEntity<Resource>` with correct content type. Path traversal guard: resolve the requested path and check `resolvedPath.startsWith(uploadRoot)`.

- [ ] **Step 6: Add public districts endpoint**

Either in `PublicSuccessStoryController` or a new `PublicDataController` at `/public/districts`. Returns `districtRepository.findAll()` mapped to `MasterDataItemDTO` (id + name), filtered to active only.

- [ ] **Step 7: Create `SuccessStoryController`**

`@RestController @RequestMapping("/success-stories") @RequiredArgsConstructor`. All authenticated endpoints as specified. Submit and resubmit handle `MultipartFile`: validate content type (image/jpeg, image/png, image/webp), save to `{uploadDir}/success-stories/{storyId}/after.{ext}` and optionally `before.{ext}`, pass paths to service. For submit, save entity first to get the ID, then save images and update paths.

- [ ] **Step 8: Verify all endpoints respond correctly**

Start the app. Test: `GET /api/v1/public/success-stories` returns empty page. `GET /api/v1/public/districts` returns district list. Authenticated endpoints return 401 without JWT.

- [ ] **Step 9: Commit**

```bash
git add Nirogi2026/src/main/java/com/example/nirogi/successstory/controller/ Nirogi2026/src/main/java/com/example/nirogi/successstory/config/ Nirogi2026/src/main/java/com/example/nirogi/auth/security/ Nirogi2026/src/main/resources/application.properties
git commit -m "feat(success-stories): add controllers, security config, image serving"
```

---

### Task 5: Frontend — Models, Service, Route Restructuring

**Files:**
- Modify: `Codex_nirogi_angular/src/app/core/models/nirogi.models.ts` — add success story types.
- Create: `Codex_nirogi_angular/src/app/core/services/success-story.service.ts`
- Modify: `Codex_nirogi_angular/src/app/app.routes.ts` — restructure for public route.
- Modify: `Codex_nirogi_angular/src/app/core/navigation/nav-items.ts` — add Success Stories nav.
- Modify: `Codex_nirogi_angular/src/app/features/layout/app-shell.component.ts` — add 'star' icon and route title.

**Interfaces:**
- Consumes: `apiUrl()` helper, `HttpClient`, `PageResponse<T>` from existing models.
- Produces:
  - Types: `StoryStatus = 'PENDING' | 'PUBLISHED' | 'REJECTED'`; `PublicSuccessStory` (id, beneficiaryFirstName, age, ageUnit, districtName, diagnosis, detectedAt, treatment, beforeImageUrl, afterImageUrl, publishedAt, hasBothImages); `SuccessStoryDetail` (all fields including PII, auditLog, piiWarning); `SuccessStoryListItem` (compact); `AuditLogEntry` (action, performedByName, performedAt, details).
  - `SuccessStoryService` with methods:
    - `getPublishedStories(districtId?: number, page?: number, size?: number): Observable<PageResponse<PublicSuccessStory>>`
    - `getPublicStory(id: number): Observable<PublicSuccessStory>`
    - `getPublicDistricts(): Observable<MasterDataItem[]>`
    - `submitStory(formData: FormData): Observable<SuccessStoryDetail>`
    - `getMyStories(): Observable<SuccessStoryListItem[]>`
    - `getMyStoryDetail(id: number): Observable<SuccessStoryDetail>`
    - `resubmitStory(id: number, formData: FormData): Observable<SuccessStoryDetail>`
    - `getStoriesForReview(status: StoryStatus, page?: number, size?: number): Observable<PageResponse<SuccessStoryDetail>>`
    - `getStoryForReview(id: number): Observable<SuccessStoryDetail>`
    - `approveStory(id: number): Observable<SuccessStoryDetail>`
    - `rejectStory(id: number, reason: string): Observable<SuccessStoryDetail>`

- [ ] **Step 1: Add types to `nirogi.models.ts`**

Add `StoryStatus`, `PublicSuccessStory`, `SuccessStoryDetail`, `SuccessStoryListItem`, `AuditLogEntry` interfaces after the existing types.

- [ ] **Step 2: Create `success-story.service.ts`**

`@Injectable({ providedIn: 'root' })`. Inject `HttpClient`. Public endpoints use `apiUrl('/public/success-stories/...')`. Authenticated endpoints use `apiUrl('/success-stories/...')`. Submit and resubmit send `FormData` via `this.http.post/put` (no `Content-Type` header — let browser set multipart boundary).

- [ ] **Step 3: Restructure `app.routes.ts`**

```typescript
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/public-home/public-home.page').then(m => m.PublicHomePage),
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.page').then(m => m.LoginPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    canActivateChild: [roleChildGuard],
    loadComponent: () => import('./features/layout/app-shell.component').then(m => m.AppShellComponent),
    children: [
      // ... all existing children unchanged ...
      {
        path: 'success-stories',
        loadComponent: () => import('./features/success-stories/success-stories.page').then(m => m.SuccessStoriesPage),
        data: { roles: ['ADMIN', 'NODAL_OFFICER'] },
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  { path: '**', redirectTo: '' },
];
```

The key: `path: ''` with `pathMatch: 'full'` for the public home is matched first for exact `/`. The authenticated shell's `path: ''` without `pathMatch` acts as a prefix for all child routes (`/dashboard`, `/success-stories`, etc.) and requires auth.

- [ ] **Step 4: Add Success Stories to `nav-items.ts`**

```typescript
{
  label: 'Success Stories',
  route: '/success-stories',
  icon: 'star',
  roles: ['ADMIN', 'NODAL_OFFICER'],
}
```

- [ ] **Step 5: Add 'star' icon SVG and route title to `app-shell.component`**

In `app-shell.component.html`, add a `@case ('star')` with a star SVG icon in the nav icon switch block. In `app-shell.component.ts`, add `'/success-stories': 'SUCCESS STORIES'` to `ROUTE_TITLES`.

- [ ] **Step 6: Verify routing works**

Start `ng serve`. Navigate to `/` — should attempt to load `PublicHomePage` (will fail since the component doesn't exist yet — that's expected; check console for the lazy-load attempt). Navigate to `/login` — should show login. After login, `/dashboard` loads the shell.

- [ ] **Step 7: Commit**

```bash
git add Codex_nirogi_angular/src/app/core/ Codex_nirogi_angular/src/app/app.routes.ts
git commit -m "feat(success-stories): add frontend types, service, route restructuring, nav item"
```

---

### Task 6: Frontend — Public Home Page

**Files:**
- Create: `Codex_nirogi_angular/src/app/features/public-home/public-home.page.ts`
- Create: `Codex_nirogi_angular/src/app/features/public-home/public-home.page.html`
- Create: `Codex_nirogi_angular/src/app/features/public-home/public-home.page.css`

**Interfaces:**
- Consumes: `SuccessStoryService.getPublishedStories()`, `SuccessStoryService.getPublicDistricts()`, `Router` for navigation.
- Produces: `PublicHomePage` standalone component — the full public page matching the design screenshots.

- [ ] **Step 1: Create `PublicHomePage` component scaffold**

Standalone component with `ChangeDetectionStrategy.OnPush`. Inject `SuccessStoryService` and `Router`. Signals: `stories` (list), `districts` (list), `selectedDistrict` (number | null), `currentPage` (number), `totalPages` (number), `loading` (boolean). `OnInit`: fetch districts and first page of stories.

- [ ] **Step 2: Build the HTML template — Navbar**

Top navbar: NIROGI logo (`/img/nirogi-haryana.png`), "NIROGI Haryana" title, "Health Department, Government of Haryana" subtitle, green badge "Government of Haryana · Health Department", right-aligned "Login" button (teal, with arrow icon) that `routerLink="/login"`.

- [ ] **Step 3: Build the HTML template — Hero section**

Dark teal gradient background (`linear-gradient(135deg, #0a4d4d 0%, #0d6b6b 50%, #0f7b7b 100%)`). Left side: headline "Free comprehensive health check-up for families having annual family income **up to ₹3 lakh**, and everyone aged **70+**" (highlight the key numbers in a lighter teal/accent color). Italic subtitle. Three CTA buttons: "Download patient report" (outlined, links to `/login`), "Read success stories" (white bg, scrolls to stories section via `#success-stories` anchor), "How it works" (white bg, scrolls to `#how-it-works`). Right side: NIROGI circular logo image. Floating decorative circles (absolute-positioned divs with `border-radius: 50%`, partial opacity, various sizes and colors — teal, green, coral). Below hero: four stat cards in a row (₹3 lakh / 2 years / 2,191 facilities / 70+ years) with teal accent text.

- [ ] **Step 4: Build the HTML template — Success Stories section**

`id="success-stories"`. Section header: "SUCCESS STORIES" label (teal, small caps), "Lives changed through early detection" heading, description text. District dropdown filter (select element bound to `selectedDistrict` signal). Card grid (3 columns, responsive). Each card: rounded image area with district badge (top-left, pill shape), "Before & after" badge (top-right, if `hasBothImages`), `afterImageUrl` as background, diagnosis title (bold), "FirstName, Age" (teal), truncated treatment (3-line clamp), "Read story →" link. Pagination: "X of Y" text + "View more stories" button.

- [ ] **Step 5: Build the HTML template — How It Works section**

`id="how-it-works"`. "HOW IT WORKS" label + "Five simple steps" heading. Five step cards with colored top borders: Step 1 teal (#0d7377), Step 2 blue (#2563eb), Step 3 orange (#ea580c), Step 4 green (#16a34a), Step 5 dark teal (#134e4a). Each card: icon (SVG), "STEP N" label in the card's color, title, description paragraph.

- [ ] **Step 6: Build the HTML template — About section**

`id="about"`. "ABOUT US" label + "About NIROGI Haryana" heading. Left column: bold intro paragraph with teal left-border accent, two more paragraphs about eligibility. Right column: 6 feature cards (2x3 grid) with icons and descriptions (income limit, age 70+, free check-up, PPP ID, e-Upchaar records, treatment/referral).

- [ ] **Step 7: Build the HTML template — Leadership section**

Four leadership cards with colored top borders (orange, teal, green, dark). Each: person silhouette icon (SVG), role title (small caps), person name. Cards for: Chief Minister — Shri Nayab Singh Saini, Health Minister — Smt. Arti Singh Rao, Additional Chief Secretary — Dr. Sumita Misra IAS, Director General — Dr. Manish Bansal.

- [ ] **Step 8: Build the HTML template — Footer**

NIROGI logo + "New Initiative for Robust and Good Health in Haryana" tagline. Right: links (Success stories, How it works, About, Download patient report). Bottom row: "Developed by Citizen Resources Information Department, Government of Haryana." + copyright + consent notice. Scroll-to-top button (bottom-right, fixed).

- [ ] **Step 9: Write the CSS**

Match exact design colors: dark teal hero gradient, white sections, light gray (#f8fafc) alternating section backgrounds. Card shadows: `0 1px 3px rgba(0,0,0,0.1)`. Teal accent: `#0d7377`. Responsive: 3-column cards on desktop, 2 on tablet, 1 on mobile. Hero stat cards: horizontal row with colored accent text. Smooth scroll behavior. Floating circles with animation (slow drift). Typography: system font stack. Card hover: subtle lift (`translateY(-2px)`). Footer: dark background (#1a1a2e or similar dark from screenshots).

- [ ] **Step 10: Verify the public home page loads at `/`**

Start `ng serve`. Navigate to `http://localhost:4200/`. Verify all sections render, layout matches screenshots, district filter works, pagination loads more stories. Login button navigates to `/login`.

- [ ] **Step 11: Commit**

```bash
git add Codex_nirogi_angular/src/app/features/public-home/
git commit -m "feat(success-stories): add public home page with all sections"
```

---

### Task 7: Frontend — Success Stories Page (Nodal Officer view + Admin view)

**Files:**
- Create: `Codex_nirogi_angular/src/app/features/success-stories/success-stories.page.ts`
- Create: `Codex_nirogi_angular/src/app/features/success-stories/success-stories.page.html`
- Create: `Codex_nirogi_angular/src/app/features/success-stories/success-stories.page.css`

**Interfaces:**
- Consumes: `SuccessStoryService` from Task 5; `AuthService` for role check and districtName; `FormBuilder` or template-driven forms.
- Produces: `SuccessStoriesPage` standalone component — dual-purpose page that shows Nodal Officer submission UI or Admin review UI based on user role.

- [ ] **Step 1: Create component scaffold with role detection**

Inject `AuthService`, `SuccessStoryService`. Signal: `isAdmin = computed(() => auth.currentUser()?.role === 'ADMIN')`. Nodal Officer signals: `showForm` (boolean), `myStories` (list), `formLoading`, `editingStoryId` (number | null). Admin signals: `activeTab` ('PENDING' | 'PUBLISHED' | 'REJECTED'), `reviewStories` (list), `tabCounts` (record), `reviewLoading`, `rejectingStoryId` (number | null), `rejectReason` (string). Load data on init based on role.

- [ ] **Step 2: Nodal Officer — "My stories" list**

Header: "PUBLIC WEBSITE" label, "Success stories" heading, description, 3-step stepper (numbered circles + text: "You submit the story" → "The State Superadmin reviews it" → "Once approved, it is shown on the public home page"). Note: the stepper text says "Superadmin" in the design but the actual reviewer is ADMIN — use "The Admin reviews it" or match exact screenshot text. "+ Share a new story" button (teal, right-aligned). Below: "My stories" section with count. Each story row: avatar circle (teal with first initial, or blue heart icon if waiting), diagnosis title + status badge, "FirstName, Age · FacilityName · Submitted DD MMM YYYY" subtitle. Rejected stories show red "Why it was sent back: {reason}" with "Edit and resubmit" button. Published stories show "Published on DD MMM YYYY".

- [ ] **Step 3: Nodal Officer — Submit form**

Shown when `showForm()` is true. Privacy notice banner (teal left-border, explains what's public vs private). Two-column form grid. Fields: Name of beneficiary* (text), Father's name* (text), Age* (number + select for years/months), Mobile No* (tel), PPP No* (text, helper "Used only for verification"), District (text, read-only, pre-filled from `auth.currentUser()?.districtName`), Diagnosis* (text), Detected at* (text, helper "Add PHC in case of AAM and CHC in case of PHC"), Detected by* (text, helper "Name and designation, for example CHO, ANM or Medical Officer"), Treatment* (textarea with word counter "X / 500 words"). Before treatment picture (optional file input, "Choose a picture — JPG, PNG or WebP, up to 5 MB"). After treatment picture* (required file input). Consent checkbox* ("The patient (or the parent or guardian of a child) has given written consent for this story and the pictures to be published on the public NIROGI website."). "Submit for approval" button (teal) + "Cancel" button. On submit: build `FormData` with JSON `story` part and image files, call `submitStory()`, on success hide form and reload my stories.

- [ ] **Step 4: Nodal Officer — Edit and resubmit flow**

When "Edit and resubmit" is clicked on a rejected story: set `editingStoryId`, show the form pre-filled with existing story data. On submit: call `resubmitStory(id, formData)`. On success: clear editing state, reload my stories.

- [ ] **Step 5: Admin — Review tabs and story cards**

Tab bar: "Waiting for review" (count), "Published" (count), "Rejected" (count). Active tab highlighted with bottom border and bold count badge. Story cards (full-width): header row with diagnosis title + district badge + status badge. "Submitted by {role} · DD MMM YYYY" (+ "Published DD MMM YYYY" if published). Detail grid: BENEFICIARY, FATHER'S NAME, AGE, MOBILE (top row), PPP NO, DETECTED AT, DETECTED BY, CONSENT (bottom row). Treatment narrative text (gray background block). Before/after image pair (if present). PII warning banner (amber, with triangle icon): "The text may contain a phone number, ID number or e-mail address. Check it before publishing." — shown when `story.piiWarning` is true. Public preview line: "Shown to the public as: **FirstName, Age** · District". Action buttons (only for PENDING tab): "Approve and publish" (teal filled) + "Send back" (teal outlined).

- [ ] **Step 6: Admin — Send back (reject) flow**

When "Send back" is clicked: show an inline textarea below the button for the rejection reason (required), with "Confirm reject" and "Cancel" buttons. On confirm: call `rejectStory(id, reason)`, reload the tab.

- [ ] **Step 7: Write CSS**

Page header: match the existing shell's page styling. Stepper: horizontal flex with numbered circles (teal bg, white text) connected by lines. Form: two-column grid with gap, full-width on mobile. File inputs: dashed border drop zone style with "Choose a picture" text. Tab bar: flex with counts in teal badges. Story cards: white bg, subtle border, rounded corners. Status badges: teal for "Waiting for review", green for "Published", red for "Rejected" — pill shape. PII warning: amber/yellow bg with darker text.

- [ ] **Step 8: Verify both views**

Log in as Nodal Officer — see submission form and my stories list. Submit a test story. Log in as Admin — see the story in "Waiting for review" tab, approve it. Check it appears in "Published" tab. Reject another — check Nodal Officer sees the reason.

- [ ] **Step 9: Commit**

```bash
git add Codex_nirogi_angular/src/app/features/success-stories/
git commit -m "feat(success-stories): add success stories page for nodal officer and admin"
```

---

### Task 8: Integration Verification and Cleanup

**Files:**
- Possibly modify: any file from Tasks 1-7 that needs a fix found during integration testing.

**Interfaces:**
- Consumes: all prior tasks.
- Produces: a working end-to-end feature.

- [ ] **Step 1: End-to-end flow test**

1. Open `/` — public home page loads with all sections.
2. Click "Login" — login page appears.
3. Log in as Nodal Officer — shell loads with "Success Stories" in sidebar.
4. Navigate to Success Stories — form and my stories visible.
5. Submit a story with before/after images — appears in "My stories" as "Waiting for review".
6. Log in as Admin — "Success Stories" in sidebar, "Waiting for review" tab shows the story.
7. Approve it — moves to "Published" tab.
8. Open `/` — the story appears in the Success Stories carousel.
9. Submit another story as Nodal Officer, Admin rejects it with a reason.
10. As Nodal Officer, see the rejection reason, click "Edit and resubmit", fix and resubmit.
11. Try submitting a second story same day — should be blocked.

- [ ] **Step 2: Fix any issues found**

Address any bugs, layout mismatches, or API errors discovered during the integration test.

- [ ] **Step 3: Verify the public page design matches screenshots**

Compare each section (hero, stats, stories, how-it-works, about, leadership, footer) against the provided screenshots. Adjust colors, spacing, typography as needed.

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "feat(success-stories): integration fixes and design polish"
```
