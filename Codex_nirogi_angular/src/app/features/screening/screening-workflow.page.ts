import {
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  computed,
  inject,
  signal,
  Type,
  ViewChild,
  ViewContainerRef,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, finalize, map, of, startWith, switchMap } from 'rxjs';

import {
  CategoryFormPayload,
  ScreeningCategory,
} from '../../core/models/nirogi.models';
import { AuthService } from '../../core/auth/auth.service';
import { BeneficiarySearchStateService } from '../../core/services/beneficiary-search-state.service';
import { LabWorkflowService } from '../../core/services/lab-workflow.service';
import { MasterDataService } from '../../core/services/master-data.service';
import { ScreeningService } from '../../core/services/screening.service';
import {
  ageDisplayFromDateOfBirth,
  calculateAgeInMonths,
  categoryFromDateOfBirth,
} from '../../core/utils/screening-category';
import { CategoryFormComponent } from './category-forms/category-form.contract';

const CATEGORY_LOADERS: Record<ScreeningCategory, () => Promise<Type<CategoryFormComponent>>> = {
  CAT1: () => import('./category-forms/cat1-form.component').then((m) => m.Cat1FormComponent),
  CAT2: () => import('./category-forms/cat2-form.component').then((m) => m.Cat2FormComponent),
  CAT3: () => import('./category-forms/cat3-form.component').then((m) => m.Cat3FormComponent),
  CAT4: () => import('./category-forms/cat4-form.component').then((m) => m.Cat4FormComponent),
  CAT5: () => import('./category-forms/cat5-form.component').then((m) => m.Cat5FormComponent),
  CAT6: () => import('./category-forms/cat6-form.component').then((m) => m.Cat6FormComponent),
};

@Component({
  selector: 'app-screening-workflow-page',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './screening-workflow.page.html',
  styleUrl: './screening-workflow.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScreeningWorkflowPage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly masterDataService = inject(MasterDataService);
  private readonly screeningService = inject(ScreeningService);
  private readonly labService = inject(LabWorkflowService);
  private readonly searchState = inject(BeneficiarySearchStateService);
  private host?: ViewContainerRef;
  private componentRef?: ComponentRef<CategoryFormComponent>;
  private payloadSubscription?: { unsubscribe(): void };
  private labTestsSubscription?: { unsubscribe(): void };

  // ── Beneficiary fields from route ────────────────────────────────────────
  readonly memberId = this.route.snapshot.queryParamMap.get('memberId') ?? '';
  readonly pppId = this.route.snapshot.queryParamMap.get('pppId') ?? '';
  readonly beneficiaryName = this.route.snapshot.queryParamMap.get('beneficiaryName') ?? '';
  readonly dateOfBirth = this.route.snapshot.queryParamMap.get('dateOfBirth') ?? '';
  readonly gender = this.route.snapshot.queryParamMap.get('gender') ?? '';
  readonly mobileNo = this.route.snapshot.queryParamMap.get('mobileNo') ?? '';
  readonly address = this.route.snapshot.queryParamMap.get('address') ?? '';
  readonly beneficiaryDistrict = this.route.snapshot.queryParamMap.get('district') ?? '';

  readonly selectedCategory: ScreeningCategory = this.dateOfBirth
    ? categoryFromDateOfBirth(this.dateOfBirth)
    : ((this.route.snapshot.queryParamMap.get('category') as ScreeningCategory | null) ?? 'CAT1');
  readonly ageLabel = this.dateOfBirth ? ageDisplayFromDateOfBirth(this.dateOfBirth) : '';

  // ── Auth user ────────────────────────────────────────────────────────────
  readonly doctorName = computed(() => {
    const u = this.auth.currentUser();
    return u ? `${u.firstName} ${u.lastName}`.trim() || u.username : '';
  });

  private readonly authDistrictId = this.auth.currentUser()?.districtId ?? null;
  private readonly authFacilityId = this.auth.currentUser()?.facilityId ?? null;

  /** True when the logged-in doctor has a pre-assigned district and facility. */
  readonly hasPreconfiguredFacility = !!(this.authDistrictId && this.authFacilityId);

  // ── Reactive form ────────────────────────────────────────────────────────
  readonly form = this.fb.group({
    districtId: this.fb.control<number | null>(this.authDistrictId, Validators.required),
    facilityId: this.fb.control<number | null>(this.authFacilityId, Validators.required),
  });

  readonly masterData = toSignal(this.masterDataService.getAll().pipe(catchError(() => of(null))), {
    initialValue: null,
  });

  readonly facilities = toSignal(
    this.form.controls.districtId.valueChanges.pipe(
      startWith(this.form.controls.districtId.value),
      switchMap((districtId) =>
        districtId ? this.masterDataService.facilitiesByDistrict(districtId) : of([]),
      ),
      catchError(() => of([])),
    ),
    { initialValue: [] },
  );

  readonly districtName = computed(() => {
    const id = this.form.controls.districtId.value;
    return this.masterData()?.districts.find((d) => d.id === id)?.name ?? '';
  });

  readonly facilityName = computed(() => {
    const id = this.form.controls.facilityId.value;
    return this.facilities().find((f) => f.id === id)?.name ?? '';
  });

  // ── UI state ─────────────────────────────────────────────────────────────
  readonly saving = signal(false);
  readonly errorMessage = signal('');
  readonly successReferenceId = signal('');
  readonly selectedTests = signal<Set<string>>(new Set());
  readonly detailsOpen = signal(true);
  readonly categoryPayload = signal<CategoryFormPayload | null>(null);
  readonly showBeneficiaryGuard = signal(!this.memberId);
  readonly today = new Date();

  @ViewChild('categoryHost', { read: ViewContainerRef })
  set categoryHost(host: ViewContainerRef) {
    this.host = host;
    this.loadCategory(this.selectedCategory);
  }

  constructor() {
    this.form.controls.districtId.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.form.controls.facilityId.setValue(null));
  }

  // ── Actions ──────────────────────────────────────────────────────────────

  toggleDetails(): void {
    this.detailsOpen.update((v) => !v);
  }

  goToBeneficiaries(): void {
    this.router.navigate(['/beneficiaries']);
  }

  dismissGuard(): void {
    this.showBeneficiaryGuard.set(false);
  }

  closeSuccessPopup(): void {
    this.successReferenceId.set('');
  }

  printForm(): void {
    this.componentRef?.instance.openAllSections();
    setTimeout(() => window.print(), 200);
  }

  saveAll(): void {
    const categoryValid = this.componentRef?.instance.isValid() ?? true;
    if (this.form.invalid || !categoryValid) {
      this.form.markAllAsTouched();
      this.componentRef?.instance.markTouched();
      return;
    }

    const { districtId, facilityId } = this.form.getRawValue();
    const payload = this.categoryPayload();

    if (!districtId || !facilityId || !payload) return;

    const tests = [...this.selectedTests()];
    this.errorMessage.set('');
    this.saving.set(true);

    this.screeningService
      .createWithData({
        memberId: this.memberId,
        category: this.selectedCategory,
        districtId,
        facilityId,
        labRequired: tests.length > 0,
        labTests: tests,
        historySection: JSON.stringify(payload.historySection),
        generalExamSection: JSON.stringify(payload.generalExamSection),
        systemicSection: JSON.stringify(payload.systemicSection),
        mandatorySection: JSON.stringify(payload.mandatorySection),
        diagnosisSection: JSON.stringify(payload.diagnosisSection),
        prescriptionSection: JSON.stringify(payload.prescriptionSection),
      })
      .pipe(
        switchMap((created) =>
          tests.length
            ? this.labService
                .createOrder({ referenceId: created.referenceId, tests })
                .pipe(map(() => created))
            : of(created),
        ),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (created) => {
          this.successReferenceId.set(created.referenceId);
          this.searchState.markAsScreened(this.memberId);
        },
        error: (err) =>
          this.errorMessage.set(err.error?.message ?? 'Unable to save screening record. Please try again.'),
      });
  }

  private async loadCategory(category: ScreeningCategory): Promise<void> {
    if (!this.host) return;

    const componentType = await CATEGORY_LOADERS[category]();
    if (this.selectedCategory !== category) return;

    this.payloadSubscription?.unsubscribe();
    this.labTestsSubscription?.unsubscribe();
    this.componentRef?.destroy();
    this.host.clear();

    this.componentRef = this.host.createComponent(componentType);

    // CAT2 shows only the age-relevant milestone bracket; other categories ignore this.
    const withAge = this.componentRef.instance as CategoryFormComponent & {
      setAgeInMonths?(months: number | null): void;
    };
    withAge.setAgeInMonths?.(this.dateOfBirth ? calculateAgeInMonths(this.dateOfBirth) : null);

    this.categoryPayload.set(this.componentRef.instance.snapshot());

    this.payloadSubscription = this.componentRef.instance.payloadChange.subscribe((p) =>
      this.categoryPayload.set(p),
    );

    this.labTestsSubscription = this.componentRef.instance.labTestsChange.subscribe((tests) =>
      this.selectedTests.set(new Set(tests)),
    );
  }
}
