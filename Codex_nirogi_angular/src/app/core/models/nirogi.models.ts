export type UserRole = 'SUPERADMIN' | 'ADMIN' | 'DOCTOR' | 'NODAL_OFFICER';
export type ScreeningCategory = 'CAT1' | 'CAT2' | 'CAT3' | 'CAT4' | 'CAT5' | 'CAT6';
export type ScreeningStatus = 'PENDING' | 'PENDING_LAB' | 'PARTIAL_COMPLETED' | 'COMPLETED' | 'REFERRED';
export type LabTestStatus = 'PENDING' | 'COMPLETED' | 'REJECTED';
export type LabOrderStatus = 'ORDERED' | 'PARTIAL_COMPLETED' | 'COMPLETED' | 'CANCELLED';
export type ReportFormat = 'csv' | 'excel';
export type IncomeBand = 'UPTO_1_8L' | 'ABOVE_1_8_TO_3L' | 'OVERALL';
export type ReportKind =
  | 'beneficiary'
  | 'cumulative'
  | 'user'
  | 'income-beneficiary'
  | 'income-cumulative'
  | 'revisited-beneficiary'
  | 'revisited-cumulative'
  | 'senior-citizen'
  | 'daily-entries';

export interface AuthUser {
  username: string;
  role: UserRole;
  firstName: string;
  lastName: string;
  districtId: number | null;
  facilityId: number | null;
  districtName: string | null;
  facilityName: string | null;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface MasterDataItem {
  id: number;
  name: string;
}

export interface MasterDataResponse {
  designations: MasterDataItem[];
  facilityTypes: MasterDataItem[];
  districts: MasterDataItem[];
}

export interface ImportResult {
  totalRecords: number;
  successCount: number;
  failedCount: number;
  errors: string[];
}

export interface Beneficiary {
  memberId: string;
  pppId: string;
  firstName: string;
  lastName: string;
  fatherHusbandFirstname?: string;
  fatherHusbandLastname?: string;
  district: string;
  blockTownCity?: string;
  wardVillage?: string;
  age?: number;
  dateOfBirth: string;
  gender: string;
  mobileNo?: string;
  address?: string;
  lastScreeningDate?: string;
  screeningStatus?: ScreeningStatus;
  category?: ScreeningCategory;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  page: number;
  size: number;
  hasNext: boolean;
  cursor?: string;
}

export interface BeneficiarySearchQuery {
  pppId: string;
  /** District NAME string (e.g. "Ambala") – the beneficiary table stores the
   *  name directly, not a numeric FK, so we send the name to the backend. */
  districtId?: string | null;
  facilityId?: number | null;
  page: number;
  size: number;
}

export interface ScreeningHistoryItem {
  referenceId: string;
  category: string;
  status: ScreeningStatus;
  screeningDate: string;
}

export interface CreateScreeningRequest {
  memberId: string;
  category: ScreeningCategory;
  districtId: number;
  facilityId: number;
  labRequired: boolean;
}

export interface ScreeningResponse {
  referenceId: string;
  status: ScreeningStatus;
  eligibleScheme?: string;
  message: string;
}

export interface SaveScreeningDataRequest {
  referenceId: string;
  historySection: string;
  generalExamSection: string;
  systemicSection: string;
  mandatorySection: string;
  diagnosisSection: string;
  prescriptionSection: string;
}

export interface ScreeningDataView extends SaveScreeningDataRequest {
  category: ScreeningCategory;
  memberId?: string;
  pppId?: string;
  beneficiaryName?: string;
  patientName?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  age?: number;
  dateOfBirth?: string;
  gender?: string;
  districtName?: string;
  facilityName?: string;
}

export interface CreateScreeningWithDataRequest {
  memberId: string;
  category: ScreeningCategory;
  districtId: number;
  facilityId: number;
  labRequired: boolean;
  labTests: string[];
  historySection: string;
  generalExamSection: string;
  systemicSection: string;
  mandatorySection: string;
  diagnosisSection: string;
  prescriptionSection: string;
}

export interface CreateLabOrderRequest {
  referenceId: string;
  tests: string[];
}

export interface LabResultItem {
  testCode: string;
  resultValue: string;
  remarks?: string;
  normalRange?: string;
}

export interface SubmitLabResultsRequest {
  referenceId: string;
  results: LabResultItem[];
}

export interface LabOrderResponse {
  message: string;
}

export interface LabTestRecord {
  testCode: string;
  testName?: string;
  normalRange?: string;
  status?: LabTestStatus;
  resultValue?: string;
  remarks?: string;
}

export interface LabQueueItem {
  referenceId: string;
  memberId: string;
  patientName: string;
  category: ScreeningCategory;
  tests: string[];
  orderedAt: string;
  dueAt: string;
  status: LabOrderStatus;
  overdue: boolean;
}

export interface ReportFilter {
  districtId?: number | null;
  facilityId?: number | null;
  category?: ScreeningCategory | null;
  fromDate?: string | null;
  toDate?: string | null;
  diagnosis?: string | null;
  status?: ScreeningStatus | null;
}

export interface CreateUserRequest {
  role: UserRole;
  firstName: string;
  lastName: string;
  mobile: string;
  email: string;
  designationId: number | null;
  districtId: number | null;
  facilityId: number | null;
  facilityTypeId: number | null;
}

export interface UserResponse extends CreateUserRequest {
  id: number;
  username: string;
  isActive: boolean;
}

export interface UserListQuery {
  districtId?: number | null;
  role?: UserRole | null;
  isActive?: boolean | null;
  page: number;
  size: number;
}

/**
 * Income bands the dashboard slices by. OVERALL counts every screening including
 * beneficiaries with no recorded income, so it can exceed the sum of the three
 * named bands.
 */
export type DashboardIncomeBand = IncomeBand | 'ABOVE_3L';

/** One income band's slice of the screening pipeline. */
export interface PipelineStats {
  total: number;
  completed: number;
  pendingLab: number;
  referred: number;
  /** Screenings of beneficiaries who have more than one screening program-wide. */
  revisited: number;
  /** Screenings of beneficiaries aged 70 or above. */
  seniors70Plus: number;
}

export interface DashboardSummary {
  totalScreenings: number;
  pendingLabReports: number;
  completedReports: number;
  referrals: number;
  /**
   * Total PPP members in scope (SUPERADMIN/ADMIN: statewide; NODAL_OFFICER/DOCTOR:
   * their own district). One beneficiary row = one member.
   */
  totalBeneficiaries: number;
  /** Distinct PPP families (distinct pppId) over the same scope. Always <= totalBeneficiaries. */
  totalFamilies: number;
  categoryCounts: Record<ScreeningCategory, number>;
  /** Always carries all four bands (zero-filled) so the filter needs no round trip. */
  pipelineByIncome: Record<DashboardIncomeBand, PipelineStats>;
  districtWiseScreenings: Array<{ district: string; count: number }>;
  /**
   * PPP members (the target population) per district. Optional until the backend sends it;
   * the dashboard ranks districts by screened / beneficiaries when it is present.
   */
  beneficiariesByDistrict?: Array<{ district: string; count: number }>;
  /**
   * Optional targets for the visit cards. `revisitTarget` is the number of repeat
   * screenings planned; `familiesScreened` is how many PPP families have a screening
   * (compared with `totalFamilies`). Missing values show as "not set".
   */
  targets?: { revisitTarget?: number; familiesScreened?: number };
  /** Per-district CAT1..CAT6 split - drives the combined categories x district panel. */
  categoriesByDistrict: Array<{
    district: string;
    categoryCounts: Record<ScreeningCategory, number>;
    total: number;
  }>;
  /** Pending-lab counts per district for the default 1-week window. Other windows load on demand. */
  pendingLabByDistrict: Array<{ district: string; count: number }>;
  diseaseStats: Array<{ diagnosis: string; count: number }>;
  doctorProductivity: Array<{ doctorName: string; completed: number; pendingLab: number }>;
  dailyTrend?: Array<{ date: string; count: number }>;
  generatedAt: string;
}

/** Windows the pending-lab-by-district filter chips select. Server enum matches. */
export type PendingLabWindow = 'WEEK' | 'MONTH' | 'YEAR' | 'OVERALL';

export interface NavItem {
  label: string;
  route: string;
  icon: string;
  roles: UserRole[];
}

export interface CategoryFormPayload {
  historySection: Record<string, unknown>;
  generalExamSection: Record<string, unknown>;
  systemicSection: Record<string, unknown>;
  mandatorySection: Record<string, unknown>;
  diagnosisSection: Record<string, unknown>;
  prescriptionSection: Record<string, unknown>;
}

export const SCREENING_CATEGORIES: Array<{ value: ScreeningCategory; label: string; ageGroup: string }> = [
  { value: 'CAT1', label: 'CAT1', ageGroup: '0-6 months' },
  { value: 'CAT2', label: 'CAT2', ageGroup: '6 months-8 years' },
  { value: 'CAT3', label: 'CAT3', ageGroup: '8-18 years' },
  { value: 'CAT4', label: 'CAT4', ageGroup: '18-40 years' },
  { value: 'CAT5', label: 'CAT5', ageGroup: '40-60 years' },
  { value: 'CAT6', label: 'CAT6', ageGroup: 'Above 60 years' },
];

export const USER_ROLES: UserRole[] = ['SUPERADMIN', 'ADMIN', 'DOCTOR', 'NODAL_OFFICER'];

/* ───────── Success stories ───────── */

export type StoryStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type StoryAgeUnit = 'MONTHS' | 'YEARS';

export interface PublicSuccessStory {
  id: number;
  firstName: string;
  age: number;
  ageUnit: StoryAgeUnit;
  district: string;
  diagnosis: string;
  detectedAt: string;
  detectedBy?: string | null;
  treatment: string;
  beforePhotoUrl?: string | null;
  afterPhotoUrl?: string | null;
  publishedAt: string;
}

export interface SuccessStoryDraft {
  beneficiaryName: string;
  fatherName: string;
  age: number;
  ageUnit: StoryAgeUnit;
  mobile: string;
  pppNo: string;
  districtId: number | null;
  districtName: string;
  diagnosis: string;
  detectedAt: string;
  detectedBy: string;
  treatment: string;
  consentGiven: boolean;
}

export interface SuccessStory extends SuccessStoryDraft {
  id: number;
  status: StoryStatus;
  district: string;
  beforePhotoUrl?: string | null;
  afterPhotoUrl?: string | null;
  submittedBy: string;
  submittedAt: string;
  publishedAt?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
}

/** Backend response shape (before mapping). */
export interface SuccessStoryResponse {
  id: number;
  beneficiaryName: string;
  fatherName: string;
  age: number;
  ageUnit: string;
  mobile: string;
  pppNo: string;
  districtId: number;
  districtName: string;
  diagnosis: string;
  detectedAt: string;
  detectedBy: string;
  treatment: string;
  consentGiven: boolean;
  beforeImageUrl: string | null;
  afterImageUrl: string | null;
  status: string;
  rejectionReason: string | null;
  submittedBy: number;
  submittedAt: string;
  reviewedBy: number | null;
  reviewedAt: string | null;
  publishedAt: string | null;
  resubmitted: boolean;
}

/** Backend list item shape (before mapping). */
export interface SuccessStoryListItem {
  id: number;
  beneficiaryName: string;
  age: number;
  ageUnit: string;
  districtName: string;
  diagnosis: string;
  status: string;
  rejectionReason: string | null;
  afterImageUrl: string | null;
  submittedAt: string;
  publishedAt: string | null;
  resubmitted: boolean;
}

export interface AuditLogEntry {
  id: number;
  action: string;
  performedBy: number;
  performedAt: string;
  details: string;
}

export interface ReviewAction {
  storyId: number;
  action: 'APPROVE' | 'REJECT';
  rejectionReason?: string;
}
