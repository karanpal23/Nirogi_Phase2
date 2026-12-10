import { ScrollingModule } from '@angular/cdk/scrolling';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, finalize, merge, of, Subject, switchMap } from 'rxjs';

import { LabQueueItem, LabTestRecord } from '../../core/models/nirogi.models';
import { LabWorkflowService } from '../../core/services/lab-workflow.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { StatusChipComponent } from '../../shared/ui/status-chip.component';

/**
 * Client-side filter for the pending lab queue. Mirrors the dashboard's
 * PendingLabWindow shape so callers can reuse the mental model, but this one is
 * evaluated on already-fetched rows - no backend round trip.
 */
export type QueueWindow = 'WEEK' | 'MONTH' | 'YEAR' | 'OVERALL';

const QUEUE_WINDOWS: ReadonlyArray<{ key: QueueWindow; label: string }> = [
  { key: 'WEEK', label: 'Last 1 week' },
  { key: 'MONTH', label: 'Last 1 month' },
  { key: 'YEAR', label: 'Last 1 year' },
  { key: 'OVERALL', label: 'Overall' },
];

/** Milliseconds per window; OVERALL disables the filter. */
const WINDOW_MS: Record<Exclude<QueueWindow, 'OVERALL'>, number> = {
  WEEK: 7 * 24 * 60 * 60 * 1000,
  MONTH: 30 * 24 * 60 * 60 * 1000,
  YEAR: 365 * 24 * 60 * 60 * 1000,
};

@Component({
  selector: 'app-lab-workflow-page',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, ScrollingModule, PageHeaderComponent, StatusChipComponent],
  templateUrl: './lab-workflow.page.html',
  styleUrl: './lab-workflow.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabWorkflowPage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly labService = inject(LabWorkflowService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly saving = signal(false);
  readonly loadingTests = signal(false);
  readonly message = signal('');
  readonly loadedTests = signal<LabTestRecord[]>([]);
  readonly resultsReadOnly = signal(false);

  /** Emitting on this subject re-fetches the pending queue from the server. */
  private readonly refreshQueue$ = new Subject<void>();

  readonly queue = toSignal(
    merge(of(null), this.refreshQueue$).pipe(
      switchMap(() =>
        this.labService.pendingQueue().pipe(catchError(() => of([] as LabQueueItem[]))),
      ),
    ),
    { initialValue: [] },
  );

  /* ===================== Client-side window filter ===================== */

  readonly queueWindows = QUEUE_WINDOWS;
  readonly queueWindow = signal<QueueWindow>('OVERALL');

  /**
   * Applies the selected window over the fetched queue on the client. OVERALL and
   * any row missing a parseable {@code orderedAt} pass through - we don't want to
   * hide a row just because its timestamp is malformed.
   */
  readonly filteredQueue = computed<LabQueueItem[]>(() => {
    const rows = this.queue();
    const window = this.queueWindow();
    if (window === 'OVERALL') {
      return rows;
    }
    const cutoff = Date.now() - WINDOW_MS[window];
    return rows.filter((row) => {
      if (!row.orderedAt) {
        return true;
      }
      const ordered = Date.parse(row.orderedAt);
      return Number.isNaN(ordered) || ordered >= cutoff;
    });
  });

  readonly form = this.fb.group({
    referenceId: ['', Validators.required],
    results: this.fb.array([this.createResultGroup('')]),
  });

  constructor() {
    this.resultRows.clear();

    // Pre-fill referenceId when navigated from the screening history "Pending Lab" button
    const prefilledRef = this.route.snapshot.queryParamMap.get('referenceId');
    if (prefilledRef) {
      this.form.controls.referenceId.setValue(prefilledRef);
      // Clear the query param so a refresh doesn't re-fill
      this.router.navigate([], {
        queryParams: {},
        replaceUrl: true,
        relativeTo: this.route,
      });
    }
  }

  get resultRows() {
    return this.form.controls.results;
  }

  loadTests(): void {
    const referenceId = this.form.controls.referenceId.value.trim();
    if (!referenceId) {
      return;
    }

    this.loadingTests.set(true);
    this.message.set('');
    this.loadedTests.set([]);
    this.resultRows.clear();
    this.resultsReadOnly.set(false);

    this.labService
      .testsByReference(referenceId)
      .pipe(finalize(() => this.loadingTests.set(false)))
      .subscribe({
        next: ({ tests, orderStatus }) => {
          this.loadedTests.set(tests);

          const alreadyCompleted = orderStatus === 'COMPLETED';

          tests.forEach((test) => {
            const group = this.createResultGroup(test.testCode, test.normalRange ?? '');
            if (alreadyCompleted && test.resultValue) {
              group.patchValue({
                resultValue: test.resultValue,
                normalRange: test.normalRange ?? '',
                remarks: test.remarks ?? '',
              });
            }
            this.resultRows.push(group);
          });

          if (alreadyCompleted) {
            this.resultsReadOnly.set(true);
            this.message.set('Lab results have already been submitted for this reference ID.');
          }

          if (!tests.length) {
            this.message.set('No lab tests found for this reference ID.');
          }
        },
        error: (error) => this.message.set(error.error?.message ?? 'Unable to fetch lab tests for this reference ID.'),
      });
  }

  submit(): void {
    if (this.form.invalid || !this.resultRows.length) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.saving.set(true);
    this.message.set('');

    this.labService
      .submitResults({
        referenceId: value.referenceId,
        results: value.results,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (response) => {
          this.message.set(response.message || 'Lab results submitted.');
          // Immediately re-fetch the pending queue so submitted item disappears
          this.refreshQueue$.next();
          // Clear the form for the next entry
          this.form.controls.referenceId.reset('');
          this.resultRows.clear();
          this.loadedTests.set([]);
        },
        error: (error) => this.message.set(error.error?.message ?? 'Unable to submit lab results.'),
      });
  }

  trackReference(_: number, item: LabQueueItem): string {
    return item.referenceId;
  }

  private createResultGroup(testCode: string, normalRange = '') {
    return this.fb.group({
      testCode: [testCode, Validators.required],
      resultValue: ['', Validators.required],
      normalRange,
      remarks: '',
    });
  }
}
