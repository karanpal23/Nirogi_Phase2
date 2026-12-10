# Project memory

Running log of decisions, gotchas, and context that isn't obvious from reading the code cold.
Update this as you go; don't let it go stale. See also `phases.md` (chronological work log) and
`rules.md` (how-to-work conventions) — this file is the "why" and "watch out for" notes, those are
the "what happened" and "how we do things" notes.

## Identity / role mapping

The product-diagram role names differ from the code's `role` enum values:

| Diagram | Code |
|---|---|
| User | `DOCTOR` |
| District User | `NODAL_OFFICER` |
| SuperAdmin | `SUPERADMIN` |
| Admin | `ADMIN` |

## Auth principal is thin

`AuthUserPrincipal` (set by `JwtFilter` into the security context) only carries `userId`,
`username`, `role`. It does **not** carry `districtId`/`facilityId`, even though the `User` entity
has them. Any backend code that needs a user's district must look it up via `UserRepository`
inside the service — don't assume you can get it off the principal or add it there casually (it's
also used across many endpoints; changing its shape is a bigger blast radius than it looks).

## `PageResponse<T>` alignment

Frontend `PageResponse<T>` aligns with Spring Data `Page<T>` using `number` (not `page`) for
current page index, and `last` (not `hasNext`) for end-of-list. If you add a new paginated
endpoint, match this shape or you'll silently break pagination on the frontend.

## Dashboard

- `GET /dashboard/summary` is role-scoped (see `architecture.md`). Cache is scope-keyed
  (`ConcurrentHashMap<String, Snapshot>` in `DashboardServiceImpl`), TTL defaults to 30s
  (`dashboard.summary.cache-ttl-seconds`), invalidated wholesale on any `DashboardChangedEvent`.
- Before this engagement, the dashboard backend didn't exist at all (see Phase 1). It was built out
  with role scoping directly (no unscoped intermediate version shipped).

## Screening category forms

- CAT1–CAT6 are **6 duplicated component files**, not one parameterized component. This is
  deliberate (simpler mental model per file, no shared-base abstraction to fight) — see `rules.md`
  §1. Always change all six together.
- Single source of truth for field lists: `category-forms/category-form-fields.ts`
  (`CATEGORY_FORM_DEFINITIONS`, `FIELD_CONFIG`).
- Field lists for CAT2–CAT6 were corrected against screenshots of the live government reference
  site (`nirogi.eupchaarharyana.org.in`) — CAT1 was **not** re-verified against a screenshot (none
  was provided), treat its field list as unconfirmed against the reference if that matters later.
- `CategoryFormPayload` sections are plain `JSON.stringify`'d blobs sent as strings — the backend
  re-parses them positionally by section name, there's no schema/DTO validation on that shape
  end-to-end. A rename on one side silently breaks the other (this already happened once with
  Diagnosis — see below).
- **CAT2 is not structurally identical to the other five anymore.** It's the only category with
  multiple age-banded milestone brackets (6mo–1yr / 1–2yr / 2–5yr), so `Cat2FormComponent` filters
  which one renders based on `setAgeInMonths(months)`, called by the page that hosts it right after
  `createComponent`. If you're diffing the six `cat*-form.component.ts/html` files expecting them
  to be identical (per `rules.md` §1), CAT2 is the deliberate exception — see `architecture.md`.
  Dental Examination was also folded into CAT2's Systemic Examination section (it used to be its
  own standalone section, like Eye Refraction/DLC were before those got merged too).

## Diagnosis / clinical flags — the bug that was found and partially fixed

- `ClinicalIndicatorExtractor.extract()` used to read a **top-level** `"diagnosis"` JSON key that
  the frontend never sent (real value was nested `Diagnosis.Diagnosis`). Result: every screening
  ever saved through that path had `diagnosisCode = "NONE"` and all disease flags `false`,
  regardless of what the doctor actually picked. **Fixed** — now reads the correct nested path and
  sets all 9 flag columns (`anemiaFlag`, `malnourishmentFlag`, `lowBirthWeightFlag`,
  `tuberculosisFlag`, `carcinomaFlag`, `diabetesFlag`, `hypertensionFlag`, `cardiacDiseaseFlag`,
  `strokeFlag`) — previously only 5 of the 9 were ever wired up, even before the JSON-path bug.
- **Not fixed**: the same extractor reads `mandatory.get("hb")`, `.get("tlc")`, `.get("rbs")`, etc.
  as top-level keys too, but those are *also* nested under the section name on the frontend side
  (`mandatorySection["Mandatory Investigations"]["Hb (in g/dl)"]`). Strong suspicion these clinical
  values (`Hb`, `TLC`, `RBS`, `Serum cholesterol`, `Blood urea`, `Serum creatinine`, `TSH`) are
  silently null in `screening_clinical_indicator` for every record. Confirmed as a likely bug, not
  fixed — wasn't in scope when found, would need its own confirmation pass (what should the JSON
  key names actually be, given they're chosen per lab value not per raw form field) before fixing.
- Diagnosis multi-select values (Anemia, Malnourishment, Low Birth Weight, Tuberculosis, Carcinoma,
  Diabetes Mellitus, Hypertension, Cardiac Disease, Stroke, None, Other) map 1:1 to the backend
  `DiagnosisCode` enum (`ANEMIA`, `MALNOURISHMENT`, `LOW_BIRTH_WEIGHT`, `TUBERCULOSIS`, `CARCINOMA`,
  `DIABETES_MELLITUS`, `HYPERTENSION`, `CARDIAC_DISEASE`, `STROKE`, `NONE`, `OTHERS`) via a label→
  code map in `ClinicalIndicatorExtractor` — if either list changes, update the other.
- National Health Programs list (confirmed by user, no canonical backend source existed before
  this): **NPCDCS, RBSK, RKSK, NTEP, NLEP, NACP, NVHCP, AMH**. Not backed by any master-data table —
  it's a hardcoded frontend constant (`NATIONAL_HEALTH_PROGRAM_OPTIONS`).
- Reason for Refer list: **For detailed evaluation, For treatment, Specialist consultation** —
  reused from what used to be a separate, now-removed "Reason For Refer Options" section.
- Per-diagnosis "Already Known / New" status is captured in the UI and saved in the raw JSON blob
  (`Diagnosis – Already Known` companion field, a label→status map) but has **no backend column** —
  nothing currently reads it structurally. If reporting needs it, that's new backend work, not a
  bug fix.

## Build/verify commands that actually work in this environment

- Frontend type-check: `cd Codex_nirogi_angular && npx tsc --noEmit -p tsconfig.app.json`
  (fast, but does **not** catch Angular template errors).
- Frontend full build (catches template errors too):
  `cd Codex_nirogi_angular && npx ng build --configuration development`.
- Backend compile: `cd Nirogi2026 && mvn -q -o compile` — in this shell environment, output is
  sometimes swallowed and `cwd` gets silently reset after the command; verify by checking the
  rebuilt `.class` file's timestamp/size under `target/classes/...` rather than trusting empty
  stdout as success.

## Things explicitly deferred / asked-and-declined so far

- Fixing the mandatory-investigations JSON-key bug (see above) — flagged, not requested.
- Adding a backend column for per-diagnosis "Already Known" status — flagged, not requested.
- Reordering GPE field display order to match the reference pixel-for-pixel where only cosmetic
  (e.g. CAT2's Pedal-oedema/Oxygen-saturation order) — treated as out of scope for a "fields"
  request; only field *presence*, section grouping, and clearly-wrong labels were corrected.
