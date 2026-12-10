# Working rules for this codebase

Conventions observed in the existing code, plus lessons learned while making changes this
engagement. Follow these before improvising a different pattern.

## Screening category forms (CAT1–CAT6)

1. **The six `cat{1..6}-form.component.{ts,html,css}` files are intentionally duplicated, not
   shared via inheritance/composition.** If you change rendering, validation, or interaction
   behavior for one category, apply the identical change to all six `.ts` files, all six `.html`
   files, and (when styling is involved) all six `.css` files. Verify with a diff across the six
   files before considering the change done — they should stay byte-identical except for the
   category name / selector / definition reference.
   **Exception**: category-specific *behavior* that genuinely doesn't apply to other categories
   (e.g. CAT2's age-based milestone-bracket filtering — no other category has multiple age-banded
   milestone sections) is allowed to diverge. When it does, note it in `phases.md` so the
   divergence is a documented decision, not a drift nobody explains.
2. **All field lists, section names, and per-field special rendering live in one file:**
   `category-forms/category-form-fields.ts`. Never hardcode a field list in a component or
   template — add it to `CATEGORY_FORM_DEFINITIONS`.
3. **Government reference site is the source of truth for field names/grouping.** When asked to
   "match the fields" against `nirogi.eupchaarharyana.org.in` screenshots, take section boundaries
   literally (e.g. Eye Refraction fields live *inside* Systemic Examination on the reference site,
   not as their own section) — don't assume a sensible-looking grouping is correct without
   checking the screenshot.
4. **A field opted into `FIELD_CONFIG` as `multiselect`/`select` changes its FormControl's value
   type** (`string[]`/companion objects instead of `string`). Anywhere raw form values are read
   generically (`snapshotCategoryForm`, `patchCategoryForm`), branch on `FIELD_CONFIG[field]?.kind`
   — don't assume every control is a plain string.
5. **Transient/UI-only controls** (like the diagnosis add-flow's pending-pick dropdowns) must be
   stripped out in `snapshotCategoryForm` before the payload is saved — they live in the same
   FormGroup for convenience but are not real data.

## Cross-cutting

6. **When you touch route access, update both `app.routes.ts` and `nav-items.ts` role arrays in
   the same change.** Nothing enforces them staying in sync.
7. **Frontend `CategoryFormPayload` sections are JSON blobs, not typed columns.** The backend
   re-parses them (`ClinicalIndicatorExtractor`, etc.) by navigating the same nested
   `{ [sectionName]: { [fieldName]: value } }` shape the frontend produces. If you rename a section
   or field on the frontend, grep the backend for the old key names — nothing will fail loudly if
   they drift, values will just silently stop populating (this already happened once — see
   `architecture.md` "Known backend/frontend contract mismatch").
8. **Role scoping belongs in the service/repository layer, not just `@PreAuthorize`.** See
   `DashboardServiceImpl`/`DashboardRepository` for the pattern: resolve `(districtId, doctorId)`
   from the authenticated user's role, pass both through every query as nullable filters, and cache
   per-scope, not globally.
9. **`SecurityUtil` only exposes `userId` and `role` from the JWT principal — not `districtId` or
   `facilityId`.** If a backend flow needs those, look the user up via `UserRepository` inside the
   service, don't try to smuggle extra claims through the principal.

## Process

10. **Before calling a frontend change done, run both:**
    `npx tsc --noEmit -p tsconfig.app.json` (type errors) and
    `npx ng build --configuration development` (catches Angular template errors `tsc` alone
    misses, e.g. bad `@if`/`@for` narrowing, bad `formControlName` bindings).
11. **Before calling a backend change done, confirm it compiles**
    (`mvn -q -o compile` from `Nirogi2026/`, or check the rebuilt `.class` file timestamp/content
    if `mvn` output is swallowed by the shell).
12. **Ambiguous UX asks involving data model changes → ask, don't guess.** Several changes in this
    engagement (multi-select vs. single-select for National Health Programs, dropdown-add-list vs.
    checkbox grid for Diagnosis, whether to fix the backend flag-extraction bug) were clarified via
    explicit questions before implementing, specifically because guessing wrong would have meant
    silently-wrong clinical data in a government system. Keep doing that.
13. **Don't scope-creep into unrelated bugs you notice.** The mandatory-investigations JSON-shape
    bug was *found* while fixing the diagnosis one, but left alone and documented instead of
    "fixed" unprompted, since it wasn't asked for and touches saved clinical data.
14. **Only take the fields/behavior actually shown or asked for — resist adding polish
    (validation, styling, "nice to have" UX) that wasn't requested.** E.g. the diagnosis list was
    explicitly asked to be plain text with no special design after an earlier iteration added chip
    styling; when in doubt, prefer removing decoration over adding it.
