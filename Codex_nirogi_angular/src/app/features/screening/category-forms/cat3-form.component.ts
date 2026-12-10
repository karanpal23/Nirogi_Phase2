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

@Component({
  selector: 'app-cat3-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './cat3-form.component.html',
  styleUrl: './cat3-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Cat3FormComponent {
  private readonly masterDataService = inject(MasterDataService);
  readonly definition = CATEGORY_FORM_DEFINITIONS.CAT3;
  readonly isLongTextField = isLongTextField;
  readonly fieldConfig = buildFieldConfigForCategory('CAT3');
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
