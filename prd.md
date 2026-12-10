# NIROGI Haryana — Product Requirements Document

## 1. What this is

A government health-screening platform for the state of Haryana. Facility-level doctors and nodal
officers screen beneficiaries against a fixed set of age-banded clinical protocols (CAT1–CAT6),
record diagnoses, order labs, and refer into national health programs. Admins and superadmins get
aggregate visibility (dashboard, reports) across districts and facilities.

The product exists to replace an existing government reference site
(`nirogi.eupchaarharyana.org.in`) with an internally-owned, extensible application — the CAT1–CAT6
screening forms in this repo were built by matching that reference site's fields screen-by-screen.

## 2. Users and roles

| Role | Diagram label | Scope |
|---|---|---|
| `SUPERADMIN` | SuperAdmin | Full access, all districts, all data |
| `ADMIN` | Admin | Full access, all districts, all data |
| `DOCTOR` | User | Own screenings only; performs screenings, orders labs |
| `NODAL_OFFICER` | District User | Own district only; edits existing screening data, views district stats |

Role is assigned per user (`users.role`) and, for `NODAL_OFFICER`/`DOCTOR`, tied to a `districtId`
and/or `facilityId` on the user record — this is what scopes their view of data (see
`architecture.md` §Dashboard scoping).

## 3. Core workflows

1. **Beneficiary search** — look up a person by PPP ID / member ID before screening.
2. **Screening (new)** — pick the beneficiary's age-derived category (CAT1: 0–6mo … CAT6: 60+yrs),
   fill the category-specific clinical form, optionally send specific investigations to the lab,
   record a diagnosis, and save. Category is auto-derived from date of birth
   (`categoryFromDateOfBirth`).
3. **Lab workflow** — investigations marked "send to lab" at screening time become pending lab
   orders; lab staff record results, which flow back into the screening record.
4. **Edit screening data** — `NODAL_OFFICER` and `SUPERADMIN` can look up a screening by reference
   ID and correct previously-entered clinical data (one edit pass, not open-ended).
5. **Dashboard** — role-scoped aggregate counts (total screenings, pending labs, completed,
   referrals, category breakdown, district breakdown, disease stats, doctor productivity).
6. **Reports** — CSV/Excel exports across 9 report types in 3 groups (beneficiary, cumulative,
   user/productivity).
7. **Admin surfaces** — Users (create/enable/disable), Facilities, Master Data (districts,
   facility types, designations).

## 4. The screening form (CAT1–CAT6)

Each category is a fixed, government-defined clinical intake form: History/Symptoms, General
Physical Examination, Systemic Examination, Mandatory Investigations (with per-field "send to lab"
checkboxes), Diagnosis, and Prescription. Fields differ per category (e.g. CAT1 is neonatal,
CAT6 is 60+ and includes a dedicated Symptoms/Complaints section) — see `architecture.md` for how
this is modeled in code, and the reference screenshots in `phases.md` for where the field lists
came from.

### Diagnosis (current behavior, as of the latest change)

- Diagnosis is **multi-select**, built one entry at a time: a "+ Add diagnosis" dropdown lists
  Anemia, Malnourishment, Low Birth Weight, Tuberculosis, Carcinoma, Diabetes Mellitus,
  Hypertension, Cardiac Disease, Stroke, None, Other.
- Picking anything other than "None" reveals a second dropdown — **Already Known / New** — which
  must be set (or left blank) before clicking **Add**.
- Added diagnoses render as **plain text** (`Anemia — Already Known`), each with a plain "Remove"
  link. No chip/badge styling, no per-row dropdown — the status is fixed at add time and can only
  be changed by removing and re-adding.
- Picking "None" clears every other selection (mutually exclusive); picking anything else clears
  "None".
- Picking "Other" makes the adjacent "Other disease / diagnosis notes" free-text field required.
- **National health programs**: single-select dropdown — NPCDCS, RBSK, RKSK, NTEP, NLEP, NACP,
  NVHCP, AMH.
- **Reason for refer**: single-select dropdown — For detailed evaluation, For treatment,
  Specialist consultation — becomes **required** once a national health program is picked.

## 5. Non-goals (current scope)

- No WebSocket/real-time push — all flows are request/response.
- No offline mode for the Angular app.
- No patient-facing UI — clinical/admin staff only.
- Dashboard freshness is near-real-time via a short TTL cache + change-event invalidation, not
  literally real-time.

## 6. Open product questions

- Should "Other" in the diagnosis list also carry an Already-Known/New status, or is it exempt?
  (Currently: it behaves like any other diagnosis — status prompt shown.)
- Backend does not yet persist the per-diagnosis "Already Known / New" status anywhere queryable
  (it's saved in the raw JSON blob but not mapped to a DB column) — flag if reporting on this is
  needed later.
- The backend's `ClinicalIndicatorExtractor` has a similar unresolved JSON-shape mismatch for the
  **mandatory investigations** section (Hb, TLC, RBS, etc. likely aren't persisting into
  `screening_clinical_indicator` correctly) — see `rules.md` and `architecture.md` for details.
  This was found, not fixed (out of scope when discovered).
