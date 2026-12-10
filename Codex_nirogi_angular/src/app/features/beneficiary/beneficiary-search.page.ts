import { ScrollingModule } from '@angular/cdk/scrolling';
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, finalize, of, startWith, switchMap } from 'rxjs';

import {
  Beneficiary,
  CategoryFormPayload,
  PageResponse,
  ScreeningDataView,
  ScreeningHistoryItem,
} from '../../core/models/nirogi.models';
import { BeneficiarySearchStateService } from '../../core/services/beneficiary-search-state.service';
import { BeneficiaryService } from '../../core/services/beneficiary.service';
import { MasterDataService } from '../../core/services/master-data.service';
import { ScreeningService } from '../../core/services/screening.service';
import {
  CATEGORY_FORM_DEFINITIONS,
  CategoryFormSection,
  REFER_SUB_FIELDS,
  screeningDataViewToPayload,
} from '../screening/category-forms/category-form-fields';
import {
  ageDisplayFromDateOfBirth,
  categoryFromDateOfBirth,
  wasScreenedWithinTwoYears,
} from '../../core/utils/screening-category';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { StatusChipComponent } from '../../shared/ui/status-chip.component';

// ── Local types ─────────────────────────────────────────────────────────────

interface ReportField {
  label: string;
  value: string;
}

interface ReportSection {
  sectionName: string;
  fields: ReportField[];
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const EMPTY_PAGE: PageResponse<Beneficiary> = {
  content: [],
  totalElements: 0,
  totalPages: 0,
  page: 0,
  size: 50,
  hasNext: false,
};

/** Search every payload bucket for a field value within the given section. */
function getFieldValue(
  payload: CategoryFormPayload,
  sectionName: string,
  fieldLabel: string,
): string {
  const buckets: Record<string, unknown>[] = [
    payload.historySection as Record<string, unknown>,
    payload.generalExamSection as Record<string, unknown>,
    payload.systemicSection as Record<string, unknown>,
    payload.mandatorySection as Record<string, unknown>,
    payload.diagnosisSection as Record<string, unknown>,
    payload.prescriptionSection as Record<string, unknown>,
  ];

  for (const bucket of buckets) {
    const sectionData = bucket[sectionName] as Record<string, unknown> | undefined;
    if (sectionData) {
      const raw = sectionData[fieldLabel];
      if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
        return String(raw);
      }
    }
  }
  return '';
}

// ── Component ────────────────────────────────────────────────────────────────

@Component({
  selector: 'app-beneficiary-search-page',
  standalone: true,
  imports: [ReactiveFormsModule, ScrollingModule, DatePipe, PageHeaderComponent, StatusChipComponent],
  templateUrl: './beneficiary-search.page.html',
  styleUrl: './beneficiary-search.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BeneficiarySearchPage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly beneficiaryService = inject(BeneficiaryService);
  private readonly masterDataService = inject(MasterDataService);
  private readonly screeningService = inject(ScreeningService);
  private readonly router = inject(Router);
  private readonly searchState = inject(BeneficiarySearchStateService);

  readonly form = this.fb.group({
    pppId: this.searchState.pppId(),
    districtName: this.fb.control<string | null>(this.searchState.districtName()),
  });
  readonly navigatingMemberId = signal('');

  /** Exposed to template for the report footer date. */
  readonly today = new Date();

  // ── History modal ─────────────────────────────────────────────────────────
  /** memberId used only for the API call – never rendered as visible text. */
  readonly historyMemberId = signal<string | null>(null);
  readonly historyBeneficiaryName = signal<string>('');
  readonly historyLoading = signal(false);
  readonly historyError = signal('');
  readonly historyItems = signal<ScreeningHistoryItem[]>([]);

  // ── Report modal ──────────────────────────────────────────────────────────
  readonly reportReferenceId = signal<string | null>(null);
  readonly reportLoading = signal(false);
  readonly reportError = signal('');
  readonly reportData = signal<ScreeningDataView | null>(null);

  /**
   * Converts the loaded ScreeningDataView into labeled sections ready for
   * display. All fields are shown; empty values display as "NA".
   */
  readonly reportSections = computed((): ReportSection[] => {
    const data = this.reportData();
    if (!data) return [];

    const payload = screeningDataViewToPayload(data);
    const definition = CATEGORY_FORM_DEFINITIONS[data.category];
    if (!definition) return [];

    return definition.sections
      .map((section: CategoryFormSection) => {
        const needForRefer = getFieldValue(payload, section.sectionName, 'Need for refer');
        const hideReferSubs = needForRefer !== 'Yes';
        const reasonForRefer = getFieldValue(payload, section.sectionName, 'Reason for refer');

        return {
          sectionName: section.sectionName,
          fields: section.fields
            .filter((fieldLabel: string) => {
              if (hideReferSubs && REFER_SUB_FIELDS.has(fieldLabel)) return false;
              if (fieldLabel === 'Reason for refer (other)' && reasonForRefer !== 'Other') return false;
              return true;
            })
            .map((fieldLabel: string) => {
              const raw = getFieldValue(payload, section.sectionName, fieldLabel);
              return { label: fieldLabel, value: raw || 'NA' };
            }),
        };
      });
  });

  // ── Master data ───────────────────────────────────────────────────────────
  readonly masterData = toSignal(
    this.masterDataService.getAll().pipe(catchError(() => of(null))),
    { initialValue: null },
  );

  // ── Search results ────────────────────────────────────────────────────────
  readonly results = toSignal(
    this.form.valueChanges.pipe(
      startWith(this.form.getRawValue()),
      debounceTime(320),
      distinctUntilChanged(
        (previous, current) => JSON.stringify(previous) === JSON.stringify(current),
      ),
      switchMap((value) =>
        this.beneficiaryService
          .search({
            pppId: value.pppId ?? '',
            districtId: value.districtName ?? null,
            page: 0,
            size: 50,
          })
          .pipe(catchError(() => of(EMPTY_PAGE))),
      ),
    ),
    { initialValue: EMPTY_PAGE },
  );

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe((v) => {
      this.searchState.save(v.pppId ?? '', v.districtName ?? null);
    });
  }

  // ── Search actions ────────────────────────────────────────────────────────

  clearSearch(): void {
    this.searchState.clear();
    this.form.reset({ pppId: '', districtName: null });
  }

  // ── History modal actions ─────────────────────────────────────────────────

  viewHistory(memberId: string, displayName: string): void {
    this.historyMemberId.set(memberId);
    this.historyBeneficiaryName.set(displayName);
    this.historyLoading.set(true);
    this.historyError.set('');
    this.historyItems.set([]);

    this.screeningService
      .getHistory(memberId)
      .pipe(finalize(() => this.historyLoading.set(false)))
      .subscribe({
        next: (items) => this.historyItems.set(items),
        error: (err) =>
          this.historyError.set(err.error?.message ?? 'Unable to load screening history.'),
      });
  }

  closeHistory(): void {
    this.historyMemberId.set(null);
    this.historyBeneficiaryName.set('');
    this.historyItems.set([]);
    this.historyError.set('');
  }

  openInLab(referenceId: string): void {
    this.closeHistory();
    this.router.navigate(['/lab'], { queryParams: { referenceId } });
  }

  // ── Report modal actions ──────────────────────────────────────────────────

  openReport(referenceId: string): void {
    this.closeHistory();
    this.reportReferenceId.set(referenceId);
    this.reportLoading.set(true);
    this.reportError.set('');
    this.reportData.set(null);

    this.screeningService
      .getData(referenceId)
      .pipe(finalize(() => this.reportLoading.set(false)))
      .subscribe({
        next: (data) => this.reportData.set(data),
        error: (err) =>
          this.reportError.set(err.error?.message ?? 'Unable to load screening report.'),
      });
  }

  closeReport(): void {
    this.reportReferenceId.set(null);
    this.reportData.set(null);
    this.reportError.set('');
  }

  printReport(): void {
    const el = document.getElementById('nirogi-report-printable');
    if (!el) return;

    const win = window.open('', '_blank', 'width=900,height=900');
    if (!win) return;

    win.document.write(`<!DOCTYPE html><html lang="en"><head>
      <meta charset="utf-8" />
      <title>Nirogi Screening Report</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: Arial, sans-serif;
          font-size: 9.5px;
          color: #111;
          padding: 12px 16px;
          line-height: 1.35;
        }
        .rpt-header { border-bottom: 2px solid #333; padding-bottom: 6px; margin-bottom: 10px; }
        .rpt-header h1 { font-size: 14px; margin-bottom: 2px; }
        .rpt-header p { color: #555; font-size: 9px; margin-top: 1px; }
        .rpt-org { font-size: 8px; color: #888; margin-bottom: 4px; letter-spacing: 0.5px; }
        .rpt-sections-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 6px 14px;
        }
        .rpt-section { break-inside: avoid; }
        .rpt-section-title {
          font-size: 8.5px;
          font-weight: bold;
          background: #f2f2f2;
          border-left: 3px solid #555;
          padding: 2px 6px;
          margin-bottom: 3px;
          text-transform: uppercase;
          letter-spacing: 0.3px;
        }
        .rpt-field {
          display: grid;
          grid-template-columns: 130px 1fr;
          gap: 1px 6px;
          padding: 1.5px 4px;
          border-bottom: 1px dotted #ddd;
        }
        .rpt-field:last-child { border-bottom: none; }
        .rpt-label { color: #555; font-size: 8.5px; }
        .rpt-value { font-weight: 600; color: #111; }
        .rpt-field--na .rpt-value { color: #bbb; font-weight: 400; font-style: italic; }
        .rpt-footer {
          margin-top: 10px;
          border-top: 1px solid #bbb;
          padding-top: 4px;
          font-size: 8px;
          color: #888;
        }
        @page { margin: 1cm; size: A4; }
      </style>
    </head><body>${el.innerHTML}</body></html>`);

    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
      win.close();
    }, 400);
  }

  // ── Result row helpers ────────────────────────────────────────────────────

  trackMemberId(_: number, beneficiary: Beneficiary): string {
    return beneficiary.memberId;
  }

  categoryLabel(beneficiary: Beneficiary): string {
    return categoryFromDateOfBirth(beneficiary.dateOfBirth);
  }

  ageLabel(beneficiary: Beneficiary): string {
    return ageDisplayFromDateOfBirth(beneficiary.dateOfBirth);
  }

  /** True when the beneficiary was screened within the last 2 years OR was
   *  screened in this browser session (immediate flip after screening). */
  recentlyScreened(beneficiary: Beneficiary): boolean {
    return (
      wasScreenedWithinTwoYears(beneficiary.lastScreeningDate) ||
      this.searchState.justScreenedMemberIds().includes(beneficiary.memberId)
    );
  }

  /** True when there is any historical screening record (regardless of age).
   *  Used to decide whether to show the View button alongside Next. */
  hasScreeningHistory(beneficiary: Beneficiary): boolean {
    return (
      !!beneficiary.lastScreeningDate ||
      this.searchState.justScreenedMemberIds().includes(beneficiary.memberId)
    );
  }

  async startScreening(beneficiary: Beneficiary): Promise<void> {
    const fullName = `${beneficiary.firstName} ${beneficiary.lastName}`.trim();

    this.navigatingMemberId.set(beneficiary.memberId);
    try {
      await this.router.navigate(['/screening/new'], {
        queryParams: {
          memberId: beneficiary.memberId,
          pppId: beneficiary.pppId,
          beneficiaryName: fullName,
          firstName: beneficiary.firstName,
          lastName: beneficiary.lastName,
          dateOfBirth: beneficiary.dateOfBirth,
          gender: beneficiary.gender,
          mobileNo: beneficiary.mobileNo ?? '',
          address: beneficiary.address ?? '',
          district: beneficiary.district,
          category: categoryFromDateOfBirth(beneficiary.dateOfBirth),
        },
      });
    } finally {
      this.navigatingMemberId.set('');
    }
  }
}
