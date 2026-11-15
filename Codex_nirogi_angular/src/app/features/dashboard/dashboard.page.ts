import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { startWith, Subject, switchMap, tap } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import {
  DashboardIncomeBand,
  PendingLabWindow,
  PipelineStats,
  ScreeningCategory,
} from '../../core/models/nirogi.models';
import { DashboardService } from '../../core/services/dashboard.service';
import { downloadCsv } from '../../core/utils/csv';
import { MetricCardComponent } from '../../shared/ui/metric-card.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { RingMeterComponent } from '../../shared/ui/ring-meter.component';
import { SectionToolbarComponent, SectionView } from '../../shared/ui/section-toolbar.component';
import { SimpleBarChartComponent } from '../../shared/ui/simple-bar-chart.component';

const STATE_NAME = 'Haryana';

/** This page is a fast-scan summary (see its own subtitle) - ranked lists are capped
 *  so a district/facility with many rows can't blow out the page height. The full
 *  list is always available via Reports, and the "+N more" hint says so explicitly. */
const ROW_CAP = 5;

export interface PipelineSegment {
  key: string;
  label: string;
  value: number;
  pct: number;
  tone: 'completed' | 'pending' | 'referred' | 'other';
}

/** Filter chips over the pipeline panel. Order = narrowest label first, OVERALL as the default. */
const INCOME_BANDS: ReadonlyArray<{ key: DashboardIncomeBand; label: string }> = [
  { key: 'OVERALL', label: 'Overall' },
  { key: 'UPTO_1_8L', label: 'Under 1.8 L' },
  { key: 'ABOVE_1_8_TO_3L', label: '1.8 - 3 L' },
  { key: 'ABOVE_3L', label: 'Above 3 L' },
];

const ZERO_STATS: PipelineStats = {
  total: 0,
  completed: 0,
  pendingLab: 0,
  referred: 0,
  revisited: 0,
  seniors70Plus: 0,
};

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    DecimalPipe,
    FormsModule,
    PageHeaderComponent,
    MetricCardComponent,
    SimpleBarChartComponent,
    RingMeterComponent,
    SectionToolbarComponent,
  ],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage {
  private readonly auth = inject(AuthService);
  private readonly dashboard = inject(DashboardService);

  readonly refreshing = signal(false);
  private readonly refresh$ = new Subject<void>();

  readonly summary = toSignal(
    this.refresh$.pipe(
      startWith(undefined),
      tap(() => this.refreshing.set(true)),
      switchMap(() => this.dashboard.getSummary().pipe(tap(() => this.refreshing.set(false)))),
    ),
    { initialValue: null },
  );

  refresh(): void {
    this.refresh$.next();
  }

  /** NODAL_OFFICER -> their district, DOCTOR -> their facility, SUPERADMIN/ADMIN -> statewide. */
  readonly scopeLabel = computed(() => {
    const user = this.auth.currentUser();
    if (!user) {
      return null;
    }
    switch (user.role) {
      case 'NODAL_OFFICER':
        return user.districtName;
      case 'DOCTOR':
        return user.facilityName;
      case 'SUPERADMIN':
      case 'ADMIN':
        return STATE_NAME;
      default:
        return null;
    }
  });

  readonly eyebrow = computed(() => {
    const label = this.scopeLabel();
    return label ? `Live operations - ${label}` : 'Live operations';
  });

  /**
   * Beneficiary (PPP family) data only has district granularity, not facility - so
   * DOCTOR sees their district here even though their operational scope elsewhere
   * (screenings) is their facility.
   */
  readonly beneficiaryScopeLabel = computed(() => {
    const user = this.auth.currentUser();
    if (!user) {
      return null;
    }
    return user.role === 'SUPERADMIN' || user.role === 'ADMIN' ? STATE_NAME : user.districtName;
  });

  readonly beneficiaryCaption = computed(() => {
    const label = this.beneficiaryScopeLabel();
    const families = this.summary()?.totalFamilies ?? 0;
    const familiesText = families.toLocaleString('en-IN');
    if (label) {
      return `Registered PPP members in ${label} across ${familiesText} famil${families === 1 ? 'y' : 'ies'}`;
    }
    return `Registered PPP members across ${familiesText} famil${families === 1 ? 'y' : 'ies'}`;
  });

  readonly totalBeneficiariesLabel = computed(() => (this.summary()?.totalBeneficiaries ?? 0).toLocaleString('en-IN'));
  readonly totalScreeningsLabel = computed(() => this.kpis().total.toLocaleString('en-IN'));

  /**
   * First-time vs revisited split under "Total screenings". Revisited comes from the
   * OVERALL income band (which sums every band, UNKNOWN included, and thus reconciles
   * with totalScreenings); first-time is derived as the remainder so the two stats
   * always sum back to the headline number.
   */
  readonly screeningsSplit = computed(() => {
    const overall = this.summary()?.pipelineByIncome?.OVERALL;
    const total = overall?.total ?? this.summary()?.totalScreenings ?? 0;
    const revisited = overall?.revisited ?? 0;
    const firstTime = Math.max(total - revisited, 0);
    return {
      firstTime: firstTime.toLocaleString('en-IN'),
      revisited: revisited.toLocaleString('en-IN'),
    };
  });

  readonly lastUpdatedLabel = computed(() => {
    const raw = this.summary()?.generatedAt;
    if (!raw) {
      return null;
    }
    const date = new Date(raw);
    return Number.isNaN(date.valueOf()) ? null : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  });

  readonly kpis = computed(() => {
    const data = this.summary();
    const total = data?.totalScreenings ?? 0;
    const pct = (value: number) => (total > 0 ? Math.round((value / total) * 100) : 0);
    const completed = data?.completedReports ?? 0;
    const pendingLab = data?.pendingLabReports ?? 0;
    const referrals = data?.referrals ?? 0;

    return {
      total,
      completed,
      completedPct: pct(completed),
      pendingLab,
      pendingLabPct: pct(pendingLab),
      referrals,
      referralsPct: pct(referrals),
    };
  });

  /* ===================== Income-band filter ===================== */

  readonly selectedBand = signal<DashboardIncomeBand>('OVERALL');

  selectBand(band: DashboardIncomeBand): void {
    this.selectedBand.set(band);
  }

  /**
   * The whole four-band map arrives with the summary, so switching chips is a pure
   * signal read - no extra request. Falls back to the top-level totals (as a single
   * OVERALL band) if the server hasn't sent pipelineByIncome, so the panel still renders.
   */
  private readonly pipelineByIncome = computed<Record<DashboardIncomeBand, PipelineStats>>(() => {
    const data = this.summary();
    if (data?.pipelineByIncome) {
      return data.pipelineByIncome;
    }
    return {
      OVERALL: {
        ...ZERO_STATS,
        total: data?.totalScreenings ?? 0,
        completed: data?.completedReports ?? 0,
        pendingLab: data?.pendingLabReports ?? 0,
        referred: data?.referrals ?? 0,
      },
      UPTO_1_8L: ZERO_STATS,
      ABOVE_1_8_TO_3L: ZERO_STATS,
      ABOVE_3L: ZERO_STATS,
    };
  });

  /** Stats for the currently selected chip - the single source for the whole panel. */
  readonly bandStats = computed<PipelineStats>(() => this.pipelineByIncome()[this.selectedBand()] ?? ZERO_STATS);

  /** Per-chip totals, shown on the chip so the operator sees the split before clicking. */
  readonly bandChips = computed(() => {
    const byBand = this.pipelineByIncome();
    return INCOME_BANDS.map((band) => ({ ...band, total: byBand[band.key]?.total ?? 0 }));
  });

  /**
   * Screenings counted in OVERALL but in none of the three named bands - the
   * beneficiary has no income on their PPP record. Surfaced as a footnote so the
   * chips visibly not summing to OVERALL reads as expected, not as a bug.
   */
  readonly unbandedScreenings = computed(() => {
    const byBand = this.pipelineByIncome();
    const named = byBand.UPTO_1_8L.total + byBand.ABOVE_1_8_TO_3L.total + byBand.ABOVE_3L.total;
    return Math.max(byBand.OVERALL.total - named, 0);
  });

  readonly bandCaption = computed(() => {
    const band = this.selectedBand();
    if (band === 'OVERALL') {
      return 'Where every screening currently stands';
    }
    const label = INCOME_BANDS.find((item) => item.key === band)?.label ?? '';
    return `Screenings for families earning ${label.toLowerCase()}`;
  });

  /** Completion ring follows the selected band, not the unfiltered total. */
  readonly bandCompletedPct = computed(() => {
    const stats = this.bandStats();
    return stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;
  });

  /**
   * The two cohorts the status breakdown can't express: repeat visitors and senior
   * citizens. Both are subsets of the band's total that overlap every status, so they
   * sit beside the pipeline bar rather than inside it. Definitions match the
   * revisited-beneficiary and senior-citizen reports exactly, so these counts
   * reconcile with the rows those exports produce.
   */
  readonly cohortStats = computed(() => {
    const stats = this.bandStats();
    const pct = (value: number) => (stats.total > 0 ? Math.round((value / stats.total) * 100) : 0);
    return [
      {
        key: 'revisited',
        label: 'Revisited',
        value: stats.revisited,
        pct: pct(stats.revisited),
        helper: 'Beneficiaries screened more than once',
      },
      {
        key: 'seniors',
        label: 'Age 70+',
        value: stats.seniors70Plus,
        pct: pct(stats.seniors70Plus),
        helper: 'Senior citizen screenings',
      },
    ];
  });

  /**
   * Part-to-whole breakdown of every screening's current state, for the selected
   * income band. "Other" covers screenings that haven't reached lab/completion/referral
   * yet (intake only) - it isn't exposed directly, so it's the remainder.
   * Colors: completed=green, pendingLab=blue, referred=amber, other=muted ink -
   * this order keeps green and amber non-adjacent (validated with
   * validate_palette.js: green/amber fails CVD separation when adjacent).
   */
  readonly pipelineSegments = computed<PipelineSegment[]>(() => {
    if (!this.summary()) {
      return [];
    }
    const stats = this.bandStats();
    const total = stats.total;
    const other = Math.max(total - stats.completed - stats.pendingLab - stats.referred, 0);
    const pct = (value: number) => (total > 0 ? (value / total) * 100 : 0);

    return [
      { key: 'completed', label: 'Completed', value: stats.completed, pct: pct(stats.completed), tone: 'completed' },
      { key: 'pendingLab', label: 'Pending lab', value: stats.pendingLab, pct: pct(stats.pendingLab), tone: 'pending' },
      { key: 'referred', label: 'Referred', value: stats.referred, pct: pct(stats.referred), tone: 'referred' },
      { key: 'other', label: 'Awaiting screening', value: other, pct: pct(other), tone: 'other' },
    ];
  });

  /* ===================== Combined categories x district panel ===================== */

  /** Category keys in display order; drives both the legend and every district row. */
  readonly categoryKeys: ReadonlyArray<ScreeningCategory> = ['CAT1', 'CAT2', 'CAT3', 'CAT4', 'CAT5', 'CAT6'];

  private readonly categoriesByDistrictList = computed(
    () => this.summary()?.categoriesByDistrict ?? [],
  );

  /**
   * Top districts by total screenings, each split into a percentage-based CAT1..CAT6
   * stack the template can render as a single horizontal bar. Percentages are computed
   * once here (not in the template) so ChangeDetection.OnPush doesn't re-run the math
   * on every tick.
   */
  readonly districtCategoryRows = computed(() =>
    this.categoriesByDistrictList()
      .slice(0, ROW_CAP)
      .map((row) => {
        const total = row.total || 0;
        return {
          district: row.district,
          total,
          segments: this.categoryKeys.map((key, index) => {
            const value = row.categoryCounts[key] ?? 0;
            return {
              key,
              value,
              pct: total > 0 ? (value / total) * 100 : 0,
              tone: `cat-${index + 1}` as const,
            };
          }),
        };
      }),
  );

  readonly districtCategoryOverflow = computed(() =>
    Math.max(this.categoriesByDistrictList().length - ROW_CAP, 0),
  );

  readonly diseaseList = computed(() => this.summary()?.diseaseStats ?? []);
  readonly diseaseChart = computed(() =>
    this.diseaseList()
      .slice(0, ROW_CAP)
      .map((item) => ({ label: item.diagnosis, value: item.count })),
  );
  readonly diseaseOverflow = computed(() => Math.max(this.diseaseList().length - ROW_CAP, 0));

  /* ===================== Pending-lab by district (windowed) ===================== */

  /** Order = default first. The 1-week snapshot arrives inside the summary payload. */
  readonly pendingLabWindows: ReadonlyArray<{ key: PendingLabWindow; label: string }> = [
    { key: 'WEEK', label: 'Last 1 week' },
    { key: 'MONTH', label: 'Last 1 month' },
    { key: 'YEAR', label: 'Last 1 year' },
    { key: 'OVERALL', label: 'Overall' },
  ];

  readonly pendingLabWindow = signal<PendingLabWindow>('WEEK');
  readonly pendingLabLoading = signal(false);

  private readonly pendingLabRefresh$ = new Subject<PendingLabWindow>();

  /**
   * The summary payload already carries the 1-week snapshot, so we seed the signal
   * from summary() for WEEK and only round-trip to the backend for the other windows.
   * Falls back to the previous rows while loading so the panel doesn't flash empty.
   */
  private readonly pendingLabRemote = toSignal(
    this.pendingLabRefresh$.pipe(
      tap(() => this.pendingLabLoading.set(true)),
      switchMap((window) =>
        this.dashboard
          .getPendingLabByDistrict(window)
          .pipe(tap(() => this.pendingLabLoading.set(false))),
      ),
    ),
    { initialValue: [] as Array<{ district: string; count: number }> },
  );

  selectPendingLabWindow(window: PendingLabWindow): void {
    if (this.pendingLabWindow() === window) {
      return;
    }
    this.pendingLabWindow.set(window);
    if (window !== 'WEEK') {
      this.pendingLabRefresh$.next(window);
    }
  }

  readonly pendingLabRows = computed(() => {
    if (this.pendingLabWindow() === 'WEEK') {
      return this.summary()?.pendingLabByDistrict ?? [];
    }
    return this.pendingLabRemote();
  });

  readonly pendingLabChart = computed(() =>
    this.pendingLabRows()
      .slice(0, ROW_CAP)
      .map((row) => ({ label: row.district, value: row.count })),
  );

  readonly pendingLabOverflow = computed(() => Math.max(this.pendingLabRows().length - ROW_CAP, 0));

  readonly pendingLabTotal = computed(() =>
    this.pendingLabRows().reduce((sum, row) => sum + (row.count || 0), 0),
  );

  readonly doctorList = computed(() => this.summary()?.doctorProductivity ?? []);
  /** Completed vs pending-lab split per doctor, as a 2-segment part-to-whole bar. */
  readonly doctorRows = computed(() =>
    this.doctorList()
      .slice(0, ROW_CAP)
      .map((doctor) => {
        const total = doctor.completed + doctor.pendingLab;
        return {
          ...doctor,
          total,
          completedPct: total > 0 ? (doctor.completed / total) * 100 : 0,
          pendingPct: total > 0 ? (doctor.pendingLab / total) * 100 : 0,
        };
      }),
  );
  readonly doctorOverflow = computed(() => Math.max(this.doctorList().length - ROW_CAP, 0));

  /* ===================== Per-panel view mode + CSV download ===================== */

  readonly pipelineView = signal<SectionView>('chart');
  readonly districtCatView = signal<SectionView>('chart');
  readonly pendingLabView = signal<SectionView>('chart');
  readonly diseaseView = signal<SectionView>('chart');
  readonly doctorView = signal<SectionView>('chart');

  private scopeSlug(): string {
    const label = this.beneficiaryScopeLabel() ?? 'all';
    return label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'all';
  }

  downloadPipeline(): void {
    const rows = this.pipelineSegments().map((s) => [
      s.label,
      s.value,
      `${Math.round(s.pct)}%`,
    ]);
    const cohortRows = this.cohortStats().map((c) => [c.label, c.value, `${c.pct}%`]);
    downloadCsv(
      `screening-pipeline-${this.selectedBand().toLowerCase()}-${this.scopeSlug()}.csv`,
      ['Segment', 'Count', 'Share'],
      rows.concat(cohortRows),
    );
  }

  downloadDistrictCategories(): void {
    const rows = this.districtCategoryRows().map((row) => [
      row.district,
      ...row.segments.map((seg) => seg.value),
      row.total,
    ]);
    downloadCsv(
      `categories-by-district-${this.scopeSlug()}.csv`,
      ['District', ...this.categoryKeys, 'Total'],
      rows,
    );
  }

  downloadPendingLab(): void {
    downloadCsv(
      `pending-lab-by-district-${this.pendingLabWindow().toLowerCase()}-${this.scopeSlug()}.csv`,
      ['District', 'Pending lab reports'],
      this.pendingLabRows().map((row) => [row.district, row.count]),
    );
  }

  downloadDiseases(): void {
    downloadCsv(
      `disease-statistics-${this.scopeSlug()}.csv`,
      ['Diagnosis', 'Count'],
      this.diseaseList().map((row) => [row.diagnosis, row.count]),
    );
  }

  downloadDoctors(): void {
    downloadCsv(
      `doctor-productivity-${this.scopeSlug()}.csv`,
      ['Doctor', 'Completed', 'Pending lab'],
      this.doctorList().map((row) => [row.doctorName, row.completed, row.pendingLab]),
    );
  }
}
