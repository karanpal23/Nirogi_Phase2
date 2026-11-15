import { ChangeDetectionStrategy, Component, computed, effect, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { startWith } from 'rxjs';

import { CategoryFormPayload } from '../../../core/models/nirogi.models';
import {
  addPendingDiagnosis,
  buildCategoryForm,
  CATEGORY_FORM_DEFINITIONS,
  FIELD_CONFIG,
  getOptionStatus,
  isLongTextField,
  isOptionSelected,
  LAB_TEST_FIELD_MAP,
  patchCategoryForm,
  selectedOptions,
  snapshotCategoryForm,
  toggleMultiSelectOption,
} from './category-form-fields';

@Component({
  selector: 'app-cat5-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './cat5-form.component.html',
  styleUrl: './cat5-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Cat5FormComponent {
  readonly definition = CATEGORY_FORM_DEFINITIONS.CAT5;
  readonly isLongTextField = isLongTextField;
  readonly fieldConfig = FIELD_CONFIG;
  readonly allLabTests = this.definition.labTests;
  readonly payloadChange = output<CategoryFormPayload>();
  readonly labTestsChange = output<string[]>();
  readonly form = buildCategoryForm(this.definition);
  readonly openSections = signal<Set<string>>(new Set<string>());
  readonly labTestsSelected = signal<Set<string>>(new Set<string>());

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

  toggleSection(name: string): void {
    this.openSections.update((s) => {
      const next = new Set(s);
      next.has(name) ? next.delete(name) : next.add(name);
      return next;
    });
  }

  openAllSections(): void {
    this.openSections.set(new Set(this.definition.sections.map((s) => s.sectionName)));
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

  isValid(): boolean {
    return this.form.valid;
  }

  markTouched(): void {
    this.form.markAllAsTouched();
  }
}
