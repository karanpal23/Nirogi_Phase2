import { ChangeDetectionStrategy, Component, computed, effect, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { catchError, of, startWith } from 'rxjs';

import { CategoryFormPayload } from '../../../core/models/nirogi.models';
import { MasterDataService } from '../../../core/services/master-data.service';
import {
  addPendingDiagnosis,
  buildCategoryForm,
  CATEGORY_FORM_DEFINITIONS,
  buildFieldConfigForCategory,
  FIELD_CONFIG,
  getOptionStatus,
  isLongTextField,
  isOptionSelected,
  LAB_TEST_FIELD_MAP,
  patchCategoryForm,
  REFER_SUB_FIELDS,
  selectedOptions,
  SelectFieldConfig,
  snapshotCategoryForm,
  toggleMultiSelectOption,
} from './category-form-fields';

/**
 * CAT2 covers 6–59 months, split into three age-banded milestone brackets. Only one bracket
 * is relevant to a given beneficiary at a time — this maps each bracket's section name to its
 * [inclusive, exclusive) age-in-months range.
 */
const MILESTONE_BRACKET_RANGES: Record<string, [number, number]> = {
  'Milestones – 6 Months to 1 Year': [6, 12],
  'Milestones – 1 to 2 Years': [12, 24],
  'Milestones – 2 to 5 Years': [24, 60],
};

@Component({
  selector: 'app-cat2-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './cat2-form.component.html',
  styleUrl: './cat2-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Cat2FormComponent {
  private readonly masterDataService = inject(MasterDataService);
  readonly definition = CATEGORY_FORM_DEFINITIONS.CAT2;
  readonly isLongTextField = isLongTextField;
  readonly fieldConfig = buildFieldConfigForCategory('CAT2');
  readonly allLabTests = this.definition.labTests;
  readonly payloadChange = output<CategoryFormPayload>();
  readonly labTestsChange = output<string[]>();
  readonly sectionOpened = output<void>();
  readonly form = buildCategoryForm(this.definition);
  readonly openSections = signal<Set<string>>(new Set<string>());
  readonly labTestsSelected = signal<Set<string>>(new Set<string>());

  private readonly masterData = toSignal(
    this.masterDataService.getAll().pipe(catchError(() => of(null))),
    { initialValue: null },
  );
  readonly districtNames = computed(() => this.masterData()?.districts.map(d => d.name) ?? []);
  readonly facilityTypeNames = computed(() => this.masterData()?.facilityTypes.map(ft => ft.name) ?? []);
  readonly referFacilityNames = signal<string[]>([]);

  /** Beneficiary's age in months, if known — drives which milestone bracket is shown. */
  private readonly ageInMonths = signal<number | null>(null);

  /**
   * Sets the beneficiary's age so the relevant milestone bracket can be shown. Pass `null`
   * when the age isn't known yet — all three brackets show as a safe fallback.
   */
  setAgeInMonths(months: number | null): void {
    this.ageInMonths.set(months);
  }

  private readonly milestoneBracket = computed<string | null>(() => {
    const months = this.ageInMonths();
    if (months === null) {
      return null;
    }
    for (const [sectionName, [min, max]] of Object.entries(MILESTONE_BRACKET_RANGES)) {
      if (months >= min && months < max) {
        return sectionName;
      }
    }
    return null;
  });

  /** Non-milestone sections are always visible; milestone sections only show the age-relevant one. */
  isSectionVisible(sectionName: string): boolean {
    if (!(sectionName in MILESTONE_BRACKET_RANGES)) {
      return true;
    }
    const bracket = this.milestoneBracket();
    return bracket === null || bracket === sectionName;
  }

  private readonly fieldToLabTestMap: ReadonlyMap<string, string> = new Map(
    this.definition.labTests.flatMap((test) =>
      (LAB_TEST_FIELD_MAP[test] ?? []).map((f): [string, string] => [f, test]),
    ),
  );

  getLabTestForField(field: string): string | null {
    return this.fieldToLabTestMap.get(field) ?? null;
  }

  readonly disabledFields = computed(() => {
    const fields = new Set<string>();
    for (const test of this.labTestsSelected()) {
      for (const f of LAB_TEST_FIELD_MAP[test] ?? []) fields.add(f);
    }
    return fields;
  });

  constructor() {
    this.form.valueChanges
      .pipe(startWith(this.form.getRawValue()), takeUntilDestroyed())
      .subscribe(() => this.payloadChange.emit(this.snapshot()));

    const districtCtrl = this.form.get(['Diagnosis', 'Refer district']);
    if (districtCtrl) {
      districtCtrl.valueChanges
        .pipe(takeUntilDestroyed())
        .subscribe((districtName: string) => {
          const md = this.masterData();
          const districtId = md?.districts.find(d => d.name === districtName)?.id;
          if (districtId) {
            this.masterDataService.facilitiesByDistrict(districtId)
              .pipe(catchError(() => of([])))
              .subscribe(facilities => this.referFacilityNames.set(facilities.map(f => f.name)));
          } else {
            this.referFacilityNames.set([]);
          }
          const facilityCtrl = this.form.get(['Diagnosis', 'Refer facility name']);
          if (facilityCtrl?.value) facilityCtrl.setValue('', { emitEvent: false });
        });
    }

    effect(() => {
      const disabled = this.disabledFields();
      for (const section of this.definition.sections) {
        const group = this.form.get(section.sectionName) as FormGroup | null;
        if (!group) continue;
        for (const field of section.fields) {
          const ctrl = group.get(field);
          if (!ctrl) continue;
          disabled.has(field) ? ctrl.disable({ emitEvent: false }) : ctrl.enable({ emitEvent: false });
        }
      }
    });
  }

  selectOptions(field: string): string[] {
    if (field === 'Refer district') return this.districtNames();
    if (field === 'Refer facility name') return this.referFacilityNames();
    const cfg = this.fieldConfig[field];
    return cfg?.kind === 'select' ? cfg.options : [];
  }

  toggleSection(name: string): void {
    this.openSections.update((s) => {
      if (s.has(name)) return new Set<string>();
      return new Set<string>([name]);
    });
    if (this.openSections().size > 0) this.sectionOpened.emit();
  }

  openAllSections(): void {
    this.openSections.set(new Set(this.definition.sections.map((s) => s.sectionName)));
  }

  closeAllSections(): void {
    this.openSections.set(new Set<string>());
  }

  toggleLabTest(test: string): void {
    this.labTestsSelected.update((s) => {
      const next = new Set(s);
      next.has(test) ? next.delete(test) : next.add(test);
      return next;
    });
    this.labTestsChange.emit([...this.labTestsSelected()]);
  }

  snapshot(): CategoryFormPayload {
    return snapshotCategoryForm(this.definition, this.form);
  }

  patchPayload(payload: CategoryFormPayload): void {
    patchCategoryForm(this.definition, this.form, payload);
    this.payloadChange.emit(this.snapshot());
  }

  isOptionSelected(sectionName: string, field: string, option: string): boolean {
    return isOptionSelected(this.form, sectionName, field, option);
  }

  toggleOption(sectionName: string, field: string, option: string): void {
    toggleMultiSelectOption(this.form, sectionName, field, option);
  }

  optionStatus(sectionName: string, field: string, option: string): string {
    return getOptionStatus(this.form, sectionName, field, option);
  }

  selectedOptions(sectionName: string, field: string): string[] {
    return selectedOptions(this.form, sectionName, field);
  }

  addDiagnosis(sectionName: string, field: string): void {
    addPendingDiagnosis(this.form, sectionName, field);
  }

  isFieldVisible(sectionName: string, field: string): boolean {
    if (!REFER_SUB_FIELDS.has(field)) return true;
    if (this.form.get([sectionName, 'Need for refer'])?.value !== 'Yes') return false;
    if (field === 'Reason for refer (other)') {
      return this.form.get([sectionName, 'Reason for refer'])?.value === 'Other';
    }
    return true;
  }

  isValid(): boolean {
    return this.form.valid;
  }

  markTouched(): void {
    this.form.markAllAsTouched();
  }
}
