import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, finalize, of } from 'rxjs';

import { ImportResult, MasterDataItem } from '../../core/models/nirogi.models';
import { MasterDataService } from '../../core/services/master-data.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'app-facilities-page',
  standalone: true,
  imports: [ReactiveFormsModule, PageHeaderComponent],
  templateUrl: './facilities.page.html',
  styleUrl: './facilities.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FacilitiesPage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly masterDataService = inject(MasterDataService);

  readonly saving = signal(false);
  readonly message = signal('');
  readonly createdFacilities = signal<MasterDataItem[]>([]);

  readonly bulkFile = signal<File | null>(null);
  readonly bulkUploading = signal(false);
  readonly bulkMessage = signal('');
  readonly bulkResult = signal<ImportResult | null>(null);

  readonly bulkDialog = viewChild<ElementRef<HTMLDialogElement>>('bulkDialog');
  readonly bulkFileInput = viewChild<ElementRef<HTMLInputElement>>('bulkFileInput');

  readonly form = this.fb.group({
    name: ['', Validators.required],
    districtId: this.fb.control<number | null>(null, Validators.required),
    facilityTypeId: this.fb.control<number | null>(null, Validators.required),
  });

  readonly masterData = toSignal(this.masterDataService.getAll().pipe(catchError(() => of(null))), {
    initialValue: null,
  });

  create(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    if (!value.districtId || !value.facilityTypeId) {
      return;
    }

    this.saving.set(true);
    this.message.set('');

    this.masterDataService
      .createFacility({
        name: value.name,
        districtId: value.districtId,
        facilityTypeId: value.facilityTypeId,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (facility) => {
          this.createdFacilities.update((items) => [facility, ...items].slice(0, 10));
          this.message.set('Facility created.');
          this.form.controls.name.reset('');
        },
        error: (error) => this.message.set(error.error?.message ?? 'Unable to create facility.'),
      });
  }

  openBulkDialog(): void {
    this.resetBulkState();
    this.bulkDialog()?.nativeElement.showModal();
  }

  closeBulkDialog(): void {
    this.bulkDialog()?.nativeElement.close();
    this.resetBulkState();
  }

  onBulkFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.bulkFile.set(input.files?.[0] ?? null);
    this.bulkMessage.set('');
    this.bulkResult.set(null);
  }

  bulkImport(): void {
    const file = this.bulkFile();
    if (!file) {
      this.bulkMessage.set('Please choose a CSV file.');
      return;
    }

    this.bulkUploading.set(true);
    this.bulkMessage.set('');
    this.bulkResult.set(null);

    this.masterDataService
      .bulkImportFacilities(file)
      .pipe(finalize(() => this.bulkUploading.set(false)))
      .subscribe({
        next: (result) => {
          this.bulkResult.set(result);
          this.bulkMessage.set(
            `Imported ${result.successCount} of ${result.totalRecords} facilities.`,
          );
        },
        error: (error) =>
          this.bulkMessage.set(error.error?.message ?? 'Unable to import facilities.'),
      });
  }

  private resetBulkState(): void {
    this.bulkFile.set(null);
    this.bulkMessage.set('');
    this.bulkResult.set(null);
    const input = this.bulkFileInput();
    if (input) {
      input.nativeElement.value = '';
    }
  }
}
