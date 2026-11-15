import { HttpEventType } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { catchError, finalize, of, startWith, switchMap } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import {
  ReportFilter,
  ReportKind,
  SCREENING_CATEGORIES,
  ScreeningStatus,
} from '../../core/models/nirogi.models';
import { MasterDataService } from '../../core/services/master-data.service';
import { ReportsService } from '../../core/services/reports.service';
import { saveBlob } from '../../core/utils/download';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

export interface ReportGroup {
  label: string;
  reports: ReportButton[];
}

export interface ReportButton {
  kind: ReportKind;
  label: string;
  description: string;
}

const STATUSES: ScreeningStatus[] = ['PENDING', 'PENDING_LAB', 'PARTIAL_COMPLETED', 'COMPLETED', 'REFERRED'];

/** DOCTOR only ever sees the "Beneficiary reports" group — matched by label below. */
const BENEFICIARY_GROUP_LABEL = 'Beneficiary reports';

const REPORT_GROUPS: ReportGroup[] = [
  {
    label: BENEFICIARY_GROUP_LABEL,
    reports: [
      { kind: 'beneficiary', label: 'Beneficiary', description: 'Per-screening record detail' },
      { kind: 'income-beneficiary', label: 'Income-based beneficiary', description: 'PPP scheme beneficiaries only' },
      { kind: 'revisited-beneficiary', label: 'Revisited beneficiary', description: 'Beneficiaries with repeat visits' },
      { kind: 'senior-citizen', label: '70+ (Senior citizen)', description: 'Beneficiaries aged 70 and above' },
      { kind: 'daily-entries', label: 'Overall entries of day', description: "Today's screening entries" },
    ],
  },
  {
    label: 'Cumulative reports',
    reports: [
      { kind: 'cumulative', label: 'Cumulative', description: 'Facility-wise aggregated totals' },
      { kind: 'income-cumulative', label: 'Income-based cumulative', description: 'Cumulative for PPP beneficiaries' },
      { kind: 'revisited-cumulative', label: 'Revisited cumulative', description: 'Cumulative for revisited cases' },
    ],
  },
  {
    label: 'User & productivity reports',
    reports: [{ kind: 'user', label: 'User (doctor) report', description: 'Per-doctor screening productivity' }],
  },
];

@Component({
  selector: 'app-reports-page',
  standalone: true,
  imports: [ReactiveFormsModule, MatProgressBarModule, PageHeaderComponent],
  templateUrl: './reports.page.html',
  styleUrl: './reports.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportsPage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly masterDataService = inject(MasterDataService);
  private readonly reportsService = inject(ReportsService);

  readonly categories = SCREENING_CATEGORIES;
  readonly statuses = STATUSES;
  readonly downloading = signal(false);
  readonly progress = signal(0);
  readonly message = signal('');

  /** DOCTOR is scoped server-side to their own facility, so hide district/facility pickers for them. */
  readonly isDoctor = computed(() => this.auth.currentUser()?.role === 'DOCTOR');

  readonly visibleGroups = computed(() =>
    this.isDoctor() ? REPORT_GROUPS.filter((g) => g.label === BENEFICIARY_GROUP_LABEL) : REPORT_GROUPS,
  );

  readonly filterForm = this.fb.group({
    reportKind: this.fb.control<ReportKind | null>(null),
    districtId: this.fb.control<number | null>(null),
    facilityId: this.fb.control<number | null>(null),
    category: this.fb.control<string | null>(null),
    status: this.fb.control<string | null>(null),
    fromDate: '',
    toDate: '',
    diagnosis: '',
  });

  readonly masterData = toSignal(this.masterDataService.getAll().pipe(catchError(() => of(null))), {
    initialValue: null,
  });

  readonly facilities = toSignal(
    this.filterForm.controls.districtId.valueChanges.pipe(
      startWith(this.filterForm.controls.districtId.value),
      switchMap((districtId) => (districtId ? this.masterDataService.facilitiesByDistrict(districtId) : of([]))),
      catchError(() => of([])),
    ),
    { initialValue: [] },
  );

  download(): void {
    const raw = this.filterForm.getRawValue();
    const kind = raw.reportKind;

    if (!kind) {
      this.message.set('Select a report first.');
      return;
    }

    const payload: ReportFilter = {
      districtId: this.isDoctor() ? null : raw.districtId,
      facilityId: this.isDoctor() ? null : raw.facilityId,
      category: raw.category as ReportFilter['category'],
      status: raw.status as ReportFilter['status'],
      fromDate: raw.fromDate || null,
      toDate: raw.toDate || null,
      diagnosis: raw.diagnosis || null,
    };

    this.downloading.set(true);
    this.progress.set(0);
    this.message.set('');

    this.reportsService
      .download(kind, 'csv', payload)
      .pipe(finalize(() => this.downloading.set(false)))
      .subscribe({
        next: (event) => {
          if (event.type === HttpEventType.DownloadProgress && event.total) {
            this.progress.set(Math.round((event.loaded / event.total) * 100));
          }

          if (event.type === HttpEventType.Response && event.body) {
            this.progress.set(100);
            saveBlob(event.body, `${kind}-report.csv`);
            this.message.set('Report downloaded successfully.');
          }
        },
        error: (error) => this.message.set(error.error?.message ?? 'Unable to download report.'),
      });
  }
}
