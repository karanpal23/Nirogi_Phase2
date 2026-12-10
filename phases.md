# Phases of attempt

A chronological log of work phases on this codebase. Newer entries at the bottom. Each phase
records what was attempted, what was decided, and what's still open — read this before re-doing
work that may already have been tried.

## Phase 1 — Architecture analysis (2026-05-20)

Read-only gap analysis, no code changed. See `PHASE1_ARCHITECTURE_ANALYSIS.md` in full. Headline
findings at the time: dashboard backend entirely absent (frontend silently showed zeros), no
pagination anywhere, no global exception handling, bean validation effectively off, no
caching/scheduling, `ddl-auto=update` on a large beneficiary table, `@CrossOrigin("*")` combined
with cookie auth. Proposed a 5-step implementation order (foundations → dashboard read model →
beneficiary search pagination → streaming reports → ingestion hardening → security/cleanup
hardening). Ended pending confirmation before Phase 2 code — that confirmation/execution isn't
recorded in this repo's history in one place, so treat items 2–5 of that plan as **still open**
unless verified against current code.

## Phase 2 — Dashboard role-based scoping + sidebar cleanup (2026-07-20)

- Built out `GET /dashboard/summary` role scoping: `SUPERADMIN`/`ADMIN` unscoped,
  `NODAL_OFFICER` scoped to their district, `DOCTOR` scoped to their own screenings. Repository
  queries took nullable `(districtId, doctorId)` filters; cache became scope-keyed instead of a
  single global snapshot.
- Removed the "Screening" sidebar nav item (route `/screening/new`) — it had no reason to be
  linked from the sidebar; the route itself was left intact for direct navigation.

## Phase 3 — Category form fields matched to government reference site (2026-07-20)

Given screenshots of `nirogi.eupchaarharyana.org.in` for CAT2–CAT6, corrected
`CATEGORY_FORM_DEFINITIONS` field-by-field against the reference:

- Added missing "Colour blindness" field (CAT2, CAT3); renamed "Colour vision" → "Colour blindness"
  (CAT4–CAT6) to match reference wording.
- Removed a bogus free-text "Symptoms / Complaints" field from CAT4/CAT5 (reference has no history
  section for those categories at all).
- CAT6: split Pallor/Jaundice-Cyanosis/Clubbing/Lymphadenopathy/Pedal-oedema out of General
  Physical Examination into their own "Symptoms/Complaints" section (matching the reference's
  distinct section), and added the missing "Respiratory rate" field to CAT6's GPE.
- Removed PSA (males) from CAT5 and CAT6 mandatory investigations (not present in the reference for
  those age bands); removed VIA/PAP smear from CAT6 too.
- Follow-up correction: moved "Eye Refraction" (Right eye / Left eye / Colour blindness) out of its
  own standalone section into `Systemic Examination` for all six categories — the reference site
  nests it there, it was initially modeled as a sibling section by mistake.
- Follow-up correction: folded the standalone "DLC" section into `Mandatory Investigations`
  (matching the reference), prefixing each field `DLC – ` (e.g. `DLC – Neutrophils (in %)`) so
  they're still identifiable once merged in.

## Phase 4 — Diagnosis / National Health Programs / Reason for Refer rework (2026-07-20)

Multiple iterations, each clarified with the user before implementing (see `rules.md` §12):

1. **v1**: Diagnosis → multi-select checkbox grid (Anemia, Malnourishment, Low Birth Weight,
   Tuberculosis, Carcinoma, Diabetes Mellitus, Hypertension, Cardiac Disease, Stroke, None, Other),
   with "Other" requiring the paired free-text field. National Health Programs and Reason for Refer
   became single-select dropdowns (NHP list confirmed by user: NPCDCS, RBSK, RKSK, NTEP, NLEP,
   NACP, NVHCP, AMH). Reason for Refer became conditionally required once an NHP is picked. Removed
   the now-redundant standalone "Reason For Refer Options" section (all 6 categories).
   - Also fixed a latent backend bug found while wiring this up: `ClinicalIndicatorExtractor` was
     reading a top-level `"diagnosis"` JSON key the frontend never sent, so diagnosis flags always
     saved as `NONE`/false. Fixed to read the correctly-nested path and populate all 9 flag columns
     (previously only 5 were ever wired).
2. **v2**: Added per-diagnosis "Already Known / New" tracking — a dropdown inline next to each
   checked diagnosis, backed by a companion `Diagnosis – Already Known` status-map control.
3. **v3**: User corrected the interaction model — replaced the checkbox grid with a
   dropdown-based "pick one, confirm status, click Add" flow that builds a removable list, rather
   than a grid of always-visible checkboxes. Added transient `pendingOptionField`/
   `pendingStatusField` companion controls (stripped before save) to back the add-flow UI.
4. **v4 (current)**: User further simplified — added diagnoses now render as **plain text**
   (`Anemia — Already Known`) with a plain "Remove" link, not a styled chip with its own per-row
   status dropdown. Status can now only be set at add time; changing it means remove + re-add.

**Still open / explicitly out of scope so far:**
- Per-diagnosis "Already Known" status is saved only in the raw `diagnosisSection` JSON blob, not
  mapped to any backend column — flagged to the user, not implemented (no existing column to map
  into, unlike the disease flags).
- The equivalent JSON-nesting bug in `ClinicalIndicatorExtractor` for the **mandatory
  investigations** section (Hb/TLC/RBS/etc.) was found but not fixed — same class of bug as the
  diagnosis one, different section, not asked for.

## Phase 5 — Project documentation (2026-07-20)

Added `prd.md`, `architecture.md`, `rules.md`, `phases.md` (this file), `color-theme.md`,
`memory.md` at the repo root, written from the accumulated context of Phases 1–4 plus a fresh read
of the current codebase state. Keep these updated as further phases land — future sessions should
read `memory.md` and this file first.

## Phase 6 — CAT2: Dental merged into Systemic, milestones filtered by age (2026-07-20)

- Merged the standalone "Dental Examination" section (single field: `Dental examination`) into
  `Systemic Examination` for CAT2 — same pattern as the earlier Eye Refraction / DLC merges, keeps
  CAT2 consistent with how the reference site groups it.
- CAT2's three milestone sections (`Milestones – 6 Months to 1 Year`, `– 1 to 2 Years`,
  `– 2 to 5 Years`) previously all rendered as separate accordions regardless of the beneficiary's
  actual age, requiring the doctor to manually pick the right one. Now `Cat2FormComponent` alone
  (not the other 5 — this is genuinely CAT2-specific, since no other category has multiple
  milestone brackets) computes the age-relevant bracket from the beneficiary's date of birth and
  hides the other two. Unknown/out-of-range age falls back to showing all three brackets (safe
  default, matches old behavior).
  - Wired via a duck-typed optional `setAgeInMonths(months: number | null)` method — deliberately
    **not** added to the shared `CategoryFormComponent` contract, since it's meaningless for
    CAT1/CAT3–6. Both `screening-workflow.page.ts` (new screening) and
    `screening-data-editor.page.ts` (edit flow) call it via
    `(instance as CategoryFormComponent & { setAgeInMonths?(...): void }).setAgeInMonths?.(...)`
    right after `createComponent`, using `calculateAgeInMonths` from `core/utils/screening-category.ts`.
  - This is the first place `cat2-form.component.ts`/`.html` intentionally diverge in *structure*
    (not just which `CATEGORY_FORM_DEFINITIONS` entry they bind to) from the other five — see
    `rules.md` §1's exception note and `architecture.md`.
