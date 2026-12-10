# Success Stories Feature — Design Document

**Date:** 2026-12-09
**Status:** Approved

---

## Intent & Why

NIROGI Haryana needs a public-facing home page at `/` that showcases real patient recovery stories to build community trust and awareness. Currently the app redirects every visitor to `/login`. The public page will display approved success stories alongside programme information (how it works, about, leadership). District Nodal Officers submit stories from the field; the Admin reviews and publishes them. This creates a moderated content pipeline with full traceability.

## Goals

- Public home page at `/` accessible without authentication, matching the provided design exactly (hero, stats, how-it-works, success stories carousel, about, leadership, footer).
- Nodal Officers can submit one success story per day with beneficiary details, treatment narrative, and before/after images.
- Admin reviews submissions: approve (publishes to public page) or reject with a reason.
- Rejected stories are visible to the submitting Nodal Officer with the rejection reason; they can edit and resubmit.
- Full audit trail: who submitted, who reviewed, when, status transitions.
- Public display never exposes PII (father's name, mobile, PPP No are hidden; only first name, age, district, diagnosis, facility, treatment, and images are shown).
- PII warning banner on the Admin review screen when the narrative text appears to contain phone numbers, ID numbers, or email addresses.

## Non-Goals

- Video uploads (images only for now — before/after JPG/PNG/WebP up to 5 MB each).
- SUPERADMIN involvement in the success story workflow (SUPERADMIN sees the nav item but the review workflow is owned by ADMIN).
- Full-text search of stories on the public page.
- Comments or threaded discussion on stories.

## Anti-Goals

- Exposing beneficiary PII (mobile, father's name, PPP No) on the public page — this would be a failure even if the feature technically works.
- Allowing unmoderated content to appear on the public page.

## Constraints

- Backend: Java 8 (javax.persistence), Spring Boot 2.x, MySQL, Lombok.
- Frontend: Angular 19 standalone components, signals, lazy loading.
- Images stored on disk (not database BLOBs) under a configurable upload directory.
- The existing authenticated routes and their guards must continue to work unchanged.

---

## Approaches Considered

### A. Split layout: Public shell + Authenticated shell (Chosen)

The `/` route loads a new `PublicHomeComponent` with its own layout (public navbar with Login button, sections, footer). All existing authenticated routes stay behind `authGuard` under a catch-all `''` path with `AppShellComponent`. The router tries the public route first (no guard), then the authenticated shell.

**Trade-off:** Requires restructuring routes slightly — the authenticated shell's `''` path with `redirectTo: 'dashboard'` moves so it doesn't swallow the public page. Clean separation of public vs. authenticated layouts.

### B. Single shell with conditional rendering

One layout component that shows either the public page or the sidebar depending on auth state.

**Trade-off:** Mixes concerns. The AppShellComponent becomes complex. Auth state must be resolved before rendering, which adds latency to the public page. Rejected.

### C. Separate Angular app for the public site

A second Angular project served alongside the authenticated app.

**Trade-off:** Overkill for a single public page. Doubles build complexity. Rejected.

**Decision:** Approach A — it's the cleanest separation and matches how the existing code is organized.

---

## Design

### 1. Database Schema

#### `success_stories` table

| Column | Type | Notes |
|--------|------|-------|
| `id` | BIGINT PK AUTO_INCREMENT | |
| `beneficiary_name` | VARCHAR(200) NOT NULL | Full name |
| `father_name` | VARCHAR(200) NOT NULL | PII — never public |
| `age` | INT NOT NULL | |
| `age_unit` | VARCHAR(10) DEFAULT 'years' | 'years' or 'months' |
| `mobile` | VARCHAR(15) NOT NULL | PII — never public |
| `ppp_no` | VARCHAR(50) NOT NULL | PII — never public |
| `district_id` | BIGINT NOT NULL | FK to districts |
| `district_name` | VARCHAR(100) NOT NULL | Denormalized for display |
| `diagnosis` | VARCHAR(500) NOT NULL | |
| `detected_at` | VARCHAR(200) NOT NULL | Facility name |
| `detected_by` | VARCHAR(200) NOT NULL | Name and designation |
| `treatment` | TEXT NOT NULL | Up to 500 words |
| `consent_given` | BOOLEAN NOT NULL DEFAULT FALSE | |
| `before_image_path` | VARCHAR(500) NULL | Optional |
| `after_image_path` | VARCHAR(500) NOT NULL | Required |
| `status` | VARCHAR(20) NOT NULL DEFAULT 'PENDING' | PENDING, PUBLISHED, REJECTED |
| `rejection_reason` | TEXT NULL | Set by Admin on reject |
| `submitted_by` | BIGINT NOT NULL | FK to users (Nodal Officer) |
| `submitted_at` | DATETIME NOT NULL | |
| `reviewed_by` | BIGINT NULL | FK to users (Admin) |
| `reviewed_at` | DATETIME NULL | |
| `published_at` | DATETIME NULL | |
| `updated_at` | DATETIME NULL | Last edit timestamp |
| `resubmitted` | BOOLEAN DEFAULT FALSE | True if edited after rejection |

#### `success_story_audit_log` table

| Column | Type | Notes |
|--------|------|-------|
| `id` | BIGINT PK AUTO_INCREMENT | |
| `story_id` | BIGINT NOT NULL | FK to success_stories |
| `action` | VARCHAR(30) NOT NULL | SUBMITTED, APPROVED, REJECTED, RESUBMITTED, EDITED |
| `performed_by` | BIGINT NOT NULL | FK to users |
| `performed_at` | DATETIME NOT NULL | |
| `details` | TEXT NULL | e.g. rejection reason |

### 2. Backend Package Structure

```
com.example.nirogi.successstory/
  enums/
    StoryStatus.java          — PENDING, PUBLISHED, REJECTED
  entity/
    SuccessStory.java
    SuccessStoryAuditLog.java
  dto/
    CreateSuccessStoryDTO.java    — Nodal Officer submission fields
    SuccessStoryResponseDTO.java  — Full detail (authenticated views)
    PublicSuccessStoryDTO.java    — Public view (no PII)
    ReviewSuccessStoryDTO.java    — Admin approve/reject payload
    SuccessStoryListItemDTO.java  — Compact list item for Nodal Officer's "My stories"
  repository/
    SuccessStoryRepository.java
    SuccessStoryAuditLogRepository.java
  service/
    SuccessStoryService.java
  serviceImpl/
    SuccessStoryServiceImpl.java
  mapper/
    SuccessStoryMapper.java
  controller/
    PublicSuccessStoryController.java   — /api/v1/public/success-stories (no auth)
    SuccessStoryController.java         — /api/v1/success-stories (authenticated)
  validator/
    SuccessStoryValidator.java
  util/
    PiiDetector.java                    — Regex check for phone/ID/email in text
```

### 3. API Endpoints

#### Public (no auth required)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/public/success-stories` | Paginated published stories. Query: `districtId`, `page`, `size`. Returns `PageResponse<PublicSuccessStoryDTO>`. |
| GET | `/api/v1/public/success-stories/{id}` | Single published story detail (public view). |
| GET | `/api/v1/public/success-stories/images/{filename}` | Serve uploaded image file. |
| GET | `/api/v1/public/districts` | List of district names for the filter dropdown. |

#### Nodal Officer (NODAL_OFFICER role)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/success-stories` | Submit a new story (multipart: JSON fields + image files). Enforces once-per-day limit. |
| GET | `/api/v1/success-stories/my` | List stories submitted by the current user. |
| GET | `/api/v1/success-stories/{id}` | View own story detail (includes rejection reason). |
| PUT | `/api/v1/success-stories/{id}` | Edit and resubmit a rejected story. Only allowed if status is REJECTED and submitter matches current user. |

#### Admin (ADMIN role)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/success-stories/review` | List stories for review. Query: `status` (PENDING/PUBLISHED/REJECTED), `page`, `size`. |
| GET | `/api/v1/success-stories/review/{id}` | View story detail for review (full info including PII). |
| PUT | `/api/v1/success-stories/review/{id}/approve` | Approve and publish. |
| PUT | `/api/v1/success-stories/review/{id}/reject` | Reject with reason (body: `{ "reason": "..." }`). |

### 4. Image Handling

- Upload via multipart form data alongside the story JSON.
- Stored under `${app.upload-dir}/success-stories/{storyId}/before.jpg` and `after.jpg`.
- Config property: `app.upload-dir=uploads` (default, relative to app working directory).
- Served publicly via a resource handler mapping `/api/v1/public/success-stories/images/**` → the upload directory.
- Max file size: 5 MB per image. Accepted types: JPG, PNG, WebP.
- SecurityConfig updated to permit `/api/v1/public/**` without auth.

### 5. Frontend Structure

#### New Components

```
features/
  public-home/
    public-home.page.ts         — The full public page (hero, stats, how-it-works, stories, about, leadership, footer)
    public-home.page.html
    public-home.page.css
  success-stories/
    success-stories.page.ts     — Router page (Nodal Officer: form + my stories; Admin: review tabs)
    success-stories.page.html
    success-stories.page.css
```

#### Route Changes

```typescript
export const routes: Routes = [
  // Public routes — no auth
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/public-home/public-home.page').then(m => m.PublicHomePage),
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.page').then(m => m.LoginPage),
  },
  // Authenticated routes — behind authGuard
  {
    path: '',
    canActivate: [authGuard],
    canActivateChild: [roleChildGuard],
    loadComponent: () => import('./features/layout/app-shell.component').then(m => m.AppShellComponent),
    children: [
      // ... existing children ...
      {
        path: 'success-stories',
        loadComponent: () => import('./features/success-stories/success-stories.page').then(m => m.SuccessStoriesPage),
        data: { roles: ['ADMIN', 'NODAL_OFFICER'] },
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
];
```

#### Navigation Update

Add to `nav-items.ts`:
```typescript
{
  label: 'Success Stories',
  route: '/success-stories',
  icon: 'star',
  roles: ['ADMIN', 'NODAL_OFFICER'],
}
```

### 6. Public Home Page Design (from screenshots)

The page has these sections top to bottom, matching the exact provided design:

1. **Navbar** — NIROGI logo + "Health Department, Government of Haryana", green dot badge "Government of Haryana - Health Department", right-aligned "Login" button (teal with arrow icon).

2. **Hero Section** — Dark teal gradient background with floating decorative circles. Left: headline text "Free comprehensive health check-up for families having annual family income up to ₹3 lakh, and everyone aged 70+", italic subtitle, three CTA buttons (Download patient report — outlined teal, Read success stories — white, How it works — white). Right: NIROGI circular logo with colored dots. Below: four stat cards (₹3 lakh income limit, 2 years repeat, 2,191 facilities, 70+ years).

3. **Success Stories Section** — Heading "Lives changed through early detection", district dropdown filter, card grid (3 columns). Each card: district badge (top-left), "Before & after" badge (top-right, if both images present), image, diagnosis title, "Name, Age" in teal, truncated treatment text, "Read story →" link. Pagination: "1 of 3" + "View more stories" button.

4. **How It Works** — 5 step cards with colored top borders (teal, blue, orange, green, dark teal), each with an icon, step number, title, description.

5. **About NIROGI Haryana** — Left: bold introductory paragraph with teal left-border accent. Right: 6 feature cards with icons (income eligibility, age 70+, free check-up, PPP ID linked, records in e-Upchaar, treatment/referral).

6. **Leadership** — 4 cards with colored top borders, person icon, title (Chief Minister, Health Minister, Additional Chief Secretary, Director General), name.

7. **Footer** — NIROGI logo + tagline, right-aligned links (Success stories, How it works, About, Download patient report). Bottom: "Developed by Citizen Resources Information Department" + copyright + consent notice.

### 7. Success Stories Page (Authenticated)

#### Nodal Officer View

- Header: "Success stories" with description and 3-step stepper (submit → review → publish).
- **"+ Share a new story" button** — opens the form inline (not a dialog).
- **Form fields:** Name of beneficiary*, Father's name*, Age* (number + years/months dropdown), Mobile*, PPP No*, District (auto-filled, read-only), Diagnosis*, Detected at*, Detected by*, Treatment (textarea, 500 word limit with counter), Before image (optional file picker), After image* (required file picker), Consent checkbox*.
- **Privacy notice** at top of form explaining what's public vs private.
- **My stories** list below with status badges, submission dates, and "Edit and resubmit" button on rejected stories with the rejection reason in red.

#### Admin View

- Header: "Success stories" with description.
- **Tab bar:** Waiting for review (count badge), Published (count badge), Rejected (count badge).
- **Story cards** show full beneficiary details (name, father's name, age, mobile, PPP No, detected at, detected by, consent status), district + status badges, narrative text, before/after images, public preview line ("Shown to the public as: FirstName, Age - District").
- **PII warning banner** (amber) when narrative contains detected phone/ID/email patterns.
- **Action buttons:** "Approve and publish" (teal) and "Send back" (outlined). Send back opens an inline text input for the rejection reason.

### 8. Security Changes

- `SecurityConfig.java`: Add `/api/v1/public/**` to `permitAll()` matchers.
- `SuccessStoryController`: `@PreAuthorize` annotations per method for NODAL_OFFICER and ADMIN roles.
- File upload size limit: Configure `spring.servlet.multipart.max-file-size=5MB` and `spring.servlet.multipart.max-request-size=15MB`.

### 9. Builder-Check Resolutions (my calls)

- **Resubmission model:** In-place edit. When a Nodal Officer edits a rejected story, the same row is updated and status flips back to PENDING. No new row, no `original_story_id` column. The audit log captures each transition (REJECTED → RESUBMITTED).
- **"Download patient report" hero button:** Links to `/login` — downloading reports requires authentication. No new backend work.
- **District dropdown on public page:** A new `/api/v1/public/districts` endpoint returns district names from the existing `District` entity. No auth required.

### 10. What's Left to the Builder

- Exact CSS values (font sizes, spacing, gradients) will be matched from the screenshots during implementation.
- The floating decorative circles in the hero section are CSS-only (absolute-positioned divs with border-radius and opacity).
- The PII regex patterns in `PiiDetector` (phone: 10-digit Indian numbers, Aadhaar-like 12-digit, email pattern).
- Whether the "once per day" limit resets at midnight IST or is a rolling 24-hour window (builder's call: midnight IST is simpler and more intuitive).
- Image resizing/compression on upload (builder's call: resize to max 1200px wide, compress to 80% JPEG quality to keep storage manageable).
