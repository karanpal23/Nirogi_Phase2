import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal, effect, ElementRef, viewChildren, AfterViewInit, OnDestroy } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { startWith, Subject, switchMap, tap } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { DashboardSummary, PipelineStats, ScreeningCategory } from '../../core/models/nirogi.models';
import { DashboardService } from '../../core/services/dashboard.service';
import { downloadCsv } from '../../core/utils/csv';
import { CountUpDirective } from '../../shared/ui/count-up.directive';
import MAP_DATA from './haryana-map-data.json';

export type MapTab = 'screenings' | 'coverage' | 'completed' | 'pendingLab' | 'referrals' | 'beneficiaries';

/* ── Demo district data (matches reference app) ─── */

const DEMO_DISTRICTS: Array<{ district: string; count: number }> = [
  { district: 'Gurugram', count: 6842 }, { district: 'Faridabad', count: 5770 },
  { district: 'Hisar', count: 4915 }, { district: 'Karnal', count: 4610 },
  { district: 'Sonipat', count: 4380 }, { district: 'Panipat', count: 4120 },
  { district: 'Rohtak', count: 3960 }, { district: 'Ambala', count: 3720 },
  { district: 'Yamunanagar', count: 3510 }, { district: 'Bhiwani', count: 3340 },
  { district: 'Sirsa', count: 3180 }, { district: 'Jind', count: 3050 },
  { district: 'Kurukshetra', count: 2890 }, { district: 'Kaithal', count: 2760 },
  { district: 'Jhajjar', count: 2540 }, { district: 'Rewari', count: 2410 },
  { district: 'Palwal', count: 2280 }, { district: 'Fatehabad', count: 2150 },
  { district: 'Mahendragarh', count: 1980 }, { district: 'Panchkula', count: 1840 },
  { district: 'Nuh', count: 1620 }, { district: 'Hansi', count: 1410 },
  { district: 'Charkhi Dadri', count: 1290 },
];

function mkCats(total: number): Record<ScreeningCategory, number> {
  return {
    CAT1: Math.round(total * 0.06), CAT2: Math.round(total * 0.15),
    CAT3: Math.round(total * 0.19), CAT4: Math.round(total * 0.26),
    CAT5: Math.round(total * 0.20), CAT6: Math.round(total * 0.14),
  };
}

const DEMO_SUMMARY: DashboardSummary = {
  totalScreenings: 74567,
  pendingLabReports: 20590,
  completedReports: 49904,
  referrals: 6039,
  totalBeneficiaries: 483408,
  totalFamilies: 123951,
  categoryCounts: { CAT1: 4474, CAT2: 11185, CAT3: 14168, CAT4: 19387, CAT5: 14913, CAT6: 10439 },
  pipelineByIncome: {
    OVERALL: { total: 74567, completed: 49904, pendingLab: 20590, referred: 6039, revisited: 11240, seniors70Plus: 6472 },
    UPTO_1_8L: { total: 37452, completed: 25100, pendingLab: 10340, referred: 3050, revisited: 0, seniors70Plus: 0 },
    ABOVE_1_8_TO_3L: { total: 20428, completed: 13680, pendingLab: 5640, referred: 1650, revisited: 0, seniors70Plus: 0 },
    ABOVE_3L: { total: 6810, completed: 4560, pendingLab: 1880, referred: 550, revisited: 0, seniors70Plus: 0 },
  },
  districtWiseScreenings: DEMO_DISTRICTS,
  targets: { revisitTarget: 20000, familiesScreened: 38420 },
  // Demo only: varied target populations so coverage differs between districts.
  beneficiariesByDistrict: DEMO_DISTRICTS.map((d, i) => ({
    district: d.district,
    count: Math.round(d.count / (0.07 + ((i * 7) % 12) * 0.012)),
  })),
  categoriesByDistrict: DEMO_DISTRICTS.map(d => ({ district: d.district, total: d.count, categoryCounts: mkCats(d.count) })),
  pendingLabByDistrict: DEMO_DISTRICTS.map(d => ({ district: d.district, count: Math.round(d.count * 0.28) })),
  diseaseStats: [
    { diagnosis: 'Anemia', count: 8352 }, { diagnosis: 'Hypertension', count: 7009 },
    { diagnosis: 'Diabetes', count: 5294 }, { diagnosis: 'Malnourishment', count: 2834 },
    { diagnosis: 'Cardiac', count: 1268 }, { diagnosis: 'Low Birth Weight', count: 671 },
    { diagnosis: 'TB', count: 447 }, { diagnosis: 'Strokes', count: 298 },
    { diagnosis: 'Carcinoma', count: 224 },
  ],
  doctorProductivity: [],
  generatedAt: new Date().toISOString(),
};

/** Demo doctors and their share of the district's lab work (demo mode only). */
const DEMO_DOCTORS: Array<[string, number]> = [
  ['Dr. Anita Sharma', 0.22], ['Dr. Rajesh Kumar', 0.19], ['Dr. Pooja Yadav', 0.17],
  ['Dr. Vikram Singh', 0.15], ['Dr. Neha Gupta', 0.14], ['Dr. Sandeep Malik', 0.13],
];

/** The statewide demo data scaled down to one district, so district demo numbers look district-sized. */
function districtDemoSummary(name: string): DashboardSummary {
  const screenings = DEMO_DISTRICTS.find((d) => d.district === name)?.count ?? 3000;
  const f = screenings / DEMO_SUMMARY.totalScreenings;
  const s = (n: number) => Math.round(n * f);
  const stats = (p: PipelineStats): PipelineStats => ({
    total: s(p.total), completed: s(p.completed), pendingLab: s(p.pendingLab),
    referred: s(p.referred), revisited: s(p.revisited), seniors70Plus: s(p.seniors70Plus),
  });
  const categoryCounts = { ...DEMO_SUMMARY.categoryCounts };
  for (const key of Object.keys(categoryCounts) as ScreeningCategory[]) categoryCounts[key] = s(categoryCounts[key]);
  const pending = s(DEMO_SUMMARY.pendingLabReports);
  const completed = s(DEMO_SUMMARY.completedReports);
  const by = DEMO_SUMMARY.pipelineByIncome;

  return {
    ...DEMO_SUMMARY,
    totalScreenings: screenings,
    pendingLabReports: pending,
    completedReports: completed,
    referrals: s(DEMO_SUMMARY.referrals),
    totalBeneficiaries: s(DEMO_SUMMARY.totalBeneficiaries),
    totalFamilies: s(DEMO_SUMMARY.totalFamilies),
    categoryCounts,
    pipelineByIncome: {
      OVERALL: stats(by.OVERALL), UPTO_1_8L: stats(by.UPTO_1_8L),
      ABOVE_1_8_TO_3L: stats(by.ABOVE_1_8_TO_3L), ABOVE_3L: stats(by.ABOVE_3L),
    },
    districtWiseScreenings: [{ district: name, count: screenings }],
    beneficiariesByDistrict: [{ district: name, count: s(DEMO_SUMMARY.totalBeneficiaries) }],
    targets: { revisitTarget: s(20000), familiesScreened: s(38420) },
    categoriesByDistrict: [],
    pendingLabByDistrict: [{ district: name, count: pending }],
    diseaseStats: DEMO_SUMMARY.diseaseStats.map((d) => ({ ...d, count: s(d.count) })),
    doctorProductivity: DEMO_DOCTORS.map(([doctorName, share]) => ({
      doctorName, completed: Math.round(completed * share), pendingLab: Math.round(pending * share),
    })),
  };
}

const DEMO_TREND: number[] = [
  1200, 1340, 1580, 1420, 1690, 1810, 1950, 2070, 1980, 2240,
  2180, 2410, 2560, 2320, 2490, 2650, 2770, 2890, 2710, 2980,
  3100, 2950, 3210, 3380, 3150, 3420, 3570, 3290, 3640, 3800,
];

export type TrendPeriod = 'WEEK' | 'MONTH' | 'YEAR';

function toIsoDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** Sums daily (or any finer) points into calendar months, oldest first. */
function groupByMonth(rows: Array<{ date: string; count: number }>): Array<{ date: string; count: number }> {
  const totals = new Map<string, number>();
  for (const r of rows) {
    const key = r.date.slice(0, 7);
    totals.set(key, (totals.get(key) ?? 0) + r.count);
  }
  return [...totals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, count]) => ({ date: `${key}-01`, count }));
}

/** Demo-only monthly series (12 months ending this month) shown while the dashboard is in demo mode. */
function demoYearSeries(scale = 1): Array<{ date: string; count: number }> {
  const counts = [31000, 33500, 36200, 34800, 38900, 41200, 43800, 42100, 45600, 48300, 50900, 53400];
  const now = new Date();
  return counts.map((count, i) => ({
    date: toIsoDate(new Date(now.getFullYear(), now.getMonth() - (counts.length - 1 - i), 1)),
    count: Math.max(1, Math.round(count * scale)),
  }));
}

/** Demo-only facility split of a district's pending lab count. */
function demoFacilities(district: string, total: number): Array<{ facility: string; count: number }> {
  const parts: Array<[string, number]> = [
    [`Civil Hospital ${district}`, 0.34],
    [`CHC ${district} North`, 0.24],
    [`CHC ${district} South`, 0.18],
    [`PHC ${district} City`, 0.14],
    [`UPHC ${district}`, 0.1],
  ];
  let left = total;
  return parts.map(([facility, share], i) => {
    const count = i === parts.length - 1 ? left : Math.round(total * share);
    left -= count;
    return { facility, count };
  });
}

const DEMO_GENDER = [
  { label: 'Female', count: 39521, color: '#0e5550' },
  { label: 'Male', count: 34674, color: '#40b8a4' },
  { label: 'Transgender', count: 373, color: '#1aa6a0' },
];

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [DecimalPipe, CountUpDirective],
  templateUrl: './admin-dashboard.page.html',
  styleUrl: './admin-dashboard.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDashboardPage implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly dashboard = inject(DashboardService);
  private readonly destroyRef = inject(DestroyRef);

  /** NODAL_OFFICER sees one district: no map, and every number the API sends is already limited to it. */
  readonly isDistrictScope = computed(() => this.auth.currentUser()?.role === 'NODAL_OFFICER');
  readonly districtName = computed(() => this.auth.currentUser()?.districtName ?? '');

  readonly mapViewBox = MAP_DATA.viewBox;
  readonly mapDistricts = MAP_DATA.districts;
  readonly mapLabels = MAP_DATA.labels;

  readonly selectedMapTab = signal<MapTab>('screenings');
  readonly selectedDistrict = signal<string | null>(null);
  readonly refreshing = signal(false);
  private readonly refresh$ = new Subject<void>();

  /* ── Period + date filter ─── */
  readonly periodOptions: ReadonlyArray<{ key: string; label: string }> = [
    { key: 'today', label: 'Today' },
    { key: '7d', label: '7 days' },
    { key: '30d', label: '30 days' },
    { key: '90d', label: '90 days' },
    { key: 'all', label: 'All time' },
    { key: 'custom', label: 'Custom' },
  ];
  readonly selectedPeriod = signal('all');
  readonly dateFrom = signal('');
  readonly dateTo = signal('');

  selectPeriod(key: string): void {
    this.selectedPeriod.set(key);
    if (key !== 'custom') {
      this.dateFrom.set('');
      this.dateTo.set('');
      this.refresh$.next();
    }
  }
  onDateFromChange(event: Event): void {
    this.dateFrom.set((event.target as HTMLInputElement).value);
  }
  onDateToChange(event: Event): void {
    this.dateTo.set((event.target as HTMLInputElement).value);
  }
  applyDateFilter(): void {
    this.refresh$.next();
  }

  private readonly _raw = toSignal(
    this.refresh$.pipe(
      startWith(undefined),
      tap(() => this.refreshing.set(true)),
      switchMap(() => this.dashboard.getSummary().pipe(tap(() => this.refreshing.set(false)))),
    ),
    { initialValue: null },
  );

  readonly isDemo = computed(() => {
    const raw = this._raw();
    return raw !== null && raw.totalScreenings === 0;
  });

  readonly summary = computed(() => {
    const raw = this._raw();
    if (raw === null) return null;
    if (raw.totalScreenings === 0) return this.isDistrictScope() ? districtDemoSummary(this.districtName()) : DEMO_SUMMARY;
    return raw;
  });

  refresh(): void { this.refresh$.next(); }

  readonly scopeLabel = computed(() => {
    const user = this.auth.currentUser();
    return user?.role === 'SUPERADMIN' || user?.role === 'ADMIN' ? 'HARYANA' : (user?.districtName ?? '');
  });

  /* ── Top-line metrics ─── */

  readonly totalBeneficiaries = computed(() => (this.summary()?.totalBeneficiaries ?? 0).toLocaleString('en-IN'));
  readonly totalFamilies = computed(() => (this.summary()?.totalFamilies ?? 0).toLocaleString('en-IN'));
  readonly totalScreenings = computed(() => (this.summary()?.totalScreenings ?? 0).toLocaleString('en-IN'));
  readonly completedReports = computed(() => (this.summary()?.completedReports ?? 0).toLocaleString('en-IN'));
  readonly pendingLab = computed(() => (this.summary()?.pendingLabReports ?? 0).toLocaleString('en-IN'));
  readonly referrals = computed(() => (this.summary()?.referrals ?? 0).toLocaleString('en-IN'));


  /* ── Trend sparkline ─── */

  readonly trendPeriodOptions: ReadonlyArray<{ key: TrendPeriod; label: string }> = [
    { key: 'WEEK', label: 'Weekly' },
    { key: 'MONTH', label: 'Monthly' },
    { key: 'YEAR', label: 'Yearly' },
  ];
  /** Weekly is the default until the user picks something else. */
  readonly trendPeriod = signal<TrendPeriod>('WEEK');

  /** undefined = not requested yet, null = server could not provide it. */
  private readonly yearTrendRemote = signal<Array<{ date: string; count: number }> | null | undefined>(undefined);
  readonly trendLoading = signal(false);

  setTrendPeriod(value: string): void {
    const period = this.trendPeriodOptions.find((o) => o.key === value)?.key;
    if (!period) return;
    this.trendPeriod.set(period);
    if (period === 'YEAR' && !this.isDemo() && this.yearTrendRemote() === undefined) {
      this.trendLoading.set(true);
      this.dashboard
        .getScreeningTrend('YEAR')
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((rows) => {
          this.yearTrendRemote.set(rows);
          this.trendLoading.set(false);
        });
    }
  }

  /** 1 for the state; the district's share of the demo state totals for a district login. */
  private readonly demoScale = computed(() =>
    this.isDistrictScope()
      ? (this.summary()?.totalScreenings ?? DEMO_SUMMARY.totalScreenings) / DEMO_SUMMARY.totalScreenings
      : 1,
  );

  /** Last 30 days of daily counts (real data, or demo data when there is none). */
  private readonly dailySeries = computed<Array<{ date: string; count: number }>>(() => {
    const trend = this.summary()?.dailyTrend;
    if (trend && trend.length > 0) return trend;
    const now = new Date();
    return DEMO_TREND.map((count, i) => {
      const d = new Date(now);
      d.setDate(d.getDate() - (DEMO_TREND.length - 1 - i));
      return { date: toIsoDate(d), count: Math.max(1, Math.round(count * this.demoScale())) };
    });
  });

  /** Points shown for the selected period. */
  private readonly trendSeries = computed<Array<{ date: string; count: number }>>(() => {
    const daily = this.dailySeries();
    switch (this.trendPeriod()) {
      case 'WEEK':
        return daily.slice(-7);
      case 'MONTH':
        return daily;
      case 'YEAR': {
        if (this.isDemo()) return demoYearSeries(this.demoScale());
        const rows = this.yearTrendRemote();
        return rows ? groupByMonth(rows).slice(-12) : [];
      }
    }
  });

  readonly trendValues = computed(() => this.trendSeries().map((d) => d.count));
  readonly trendTotal = computed(() => this.trendValues().reduce((s, v) => s + v, 0));
  readonly trendEmpty = computed(() => this.trendSeries().length === 0);

  readonly trendSubtitle = computed(() => {
    switch (this.trendPeriod()) {
      case 'WEEK': return 'Daily screenings · last 7 days';
      case 'MONTH': return 'Daily screenings · last 30 days';
      case 'YEAR': return 'Monthly screenings · last 12 months';
    }
  });

  /** Recent window vs the window just before it (7 days for weekly, else half of the points). */
  private readonly trendCompare = computed(() => {
    const period = this.trendPeriod();
    const unit = period === 'YEAR' ? 'months' : 'days';
    const source = period === 'WEEK' ? this.dailySeries() : this.trendSeries();
    const values = source.map((d) => d.count);
    const n = period === 'WEEK' ? 7 : Math.floor(values.length / 2);
    if (n < 1 || values.length < n * 2) return null;
    const sum = (arr: number[]) => arr.reduce((s, v) => s + v, 0);
    const recent = sum(values.slice(-n));
    const prev = sum(values.slice(-n * 2, -n));
    const pct = prev > 0 ? ((recent - prev) / prev) * 100 : 0;
    return { pct, prev, label: `previous ${n} ${unit}` };
  });

  readonly trendChange = computed(() => {
    const c = this.trendCompare();
    if (!c) return '0.0%';
    return c.pct >= 0 ? `+${c.pct.toFixed(1)}%` : `${c.pct.toFixed(1)}%`;
  });
  readonly trendIsUp = computed(() => (this.trendCompare()?.pct ?? 0) >= 0);
  readonly trendPrevText = computed(() => {
    const c = this.trendCompare();
    return c ? `vs ${c.label}: ${c.prev.toLocaleString('en-IN')} screenings` : '';
  });

  /** One point per bar in the chart, in the 400 x 100 chart space, with its tooltip label. */
  readonly trendPoints = computed(() => {
    const series = this.trendSeries();
    if (series.length === 0) return [];
    const w = 400, h = 100, padX = 4, padY = 10;
    const counts = series.map((d) => d.count);
    const maxV = Math.max(...counts);
    const minV = Math.min(...counts);
    const range = maxV - minV || 1;
    const yearly = this.trendPeriod() === 'YEAR';
    return series.map((d, i) => {
      const date = new Date(d.date + 'T00:00:00');
      return {
        x: series.length === 1 ? w / 2 : padX + (i / (series.length - 1)) * (w - padX * 2),
        y: padY + ((maxV - d.count) / range) * (h - padY * 2),
        count: d.count,
        label: yearly
          ? date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
          : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      };
    });
  });

  /** Index of the point under the cursor, for the hover tooltip. */
  readonly trendHover = signal<number | null>(null);
  readonly trendHoverPoint = computed(() => {
    const i = this.trendHover();
    return i === null ? null : (this.trendPoints()[i] ?? null);
  });

  readonly trendSvgPath = computed(() => {
    const points = this.trendPoints();
    if (points.length === 0) return { line: '', area: '' };
    const list = points.length === 1 ? [points[0], { ...points[0] }] : points;
    const line = list.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const area = line + ` L${list[list.length - 1].x.toFixed(1)},100 L${list[0].x.toFixed(1)},100 Z`;
    return { line, area };
  });

  readonly trendDates = computed(() => {
    const series = this.trendSeries();
    const period = this.trendPeriod();
    const fmt = (iso: string) => {
      const d = new Date(iso + 'T00:00:00');
      if (period === 'WEEK') return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
      if (period === 'YEAR') return d.toLocaleDateString('en-IN', { month: 'short' });
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    };
    if (period === 'MONTH') {
      const step = Math.max(1, Math.floor(series.length / 5));
      return series.filter((_, i) => i % step === 0).map((d) => fmt(d.date));
    }
    return series.map((d) => fmt(d.date));
  });

  /* ── Pending lab tests: all districts, then facilities of one district ─── */

  /** '' = all districts. */
  readonly labDistrict = signal(this.isDistrictScope() ? this.districtName() : '');
  readonly labFacilitiesLoading = signal(false);
  /** Per district: undefined = not requested, null = server could not provide it. */
  private readonly labFacilitiesRemote = signal<Record<string, Array<{ facility: string; count: number }> | null>>({});

  readonly labDistrictRows = computed(() => {
    const rows = [...(this.summary()?.pendingLabByDistrict ?? [])].sort((a, b) => b.count - a.count);
    const max = rows[0]?.count || 1;
    return rows.map((r, i) => ({ ...r, rank: i + 1, pct: Math.round((r.count / max) * 100) }));
  });

  readonly labDistrictNames = computed(() =>
    this.labDistrictRows().map((r) => r.district).sort((a, b) => a.localeCompare(b)),
  );

  readonly labTotal = computed(() => {
    const selected = this.labDistrict();
    const rows = this.labDistrictRows();
    if (!selected) return rows.reduce((s, r) => s + r.count, 0);
    return rows.find((r) => r.district === selected)?.count ?? 0;
  });

  readonly labSubtitle = computed(() => {
    const total = this.labTotal().toLocaleString('en-IN');
    const district = this.labDistrict();
    return district ? `${district} facilities · ${total} pending` : `All districts · ${total} pending`;
  });

  private readonly labFacilitySource = computed<Array<{ facility: string; count: number }> | null>(() => {
    const name = this.labDistrict();
    if (!name) return [];
    if (this.isDemo()) return demoFacilities(name, this.labTotal());
    return this.labFacilitiesRemote()[name] ?? [];
  });

  readonly labFacilityRows = computed(() => {
    const rows = [...(this.labFacilitySource() ?? [])].sort((a, b) => b.count - a.count);
    const max = rows[0]?.count || 1;
    return rows.map((r, i) => ({ ...r, rank: i + 1, pct: Math.round((r.count / max) * 100) }));
  });

  readonly labFacilitiesUnavailable = computed(() => this.labFacilitySource() === null);

  selectLabDistrict(name: string): void {
    this.labDistrict.set(name);
    if (!name || this.isDemo() || name in this.labFacilitiesRemote()) return;
    this.labFacilitiesLoading.set(true);
    this.dashboard
      .getPendingLabByFacility(name)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((rows) => {
        this.labFacilitiesRemote.update((m) => ({ ...m, [name]: rows }));
        this.labFacilitiesLoading.set(false);
      });
  }

  /* ── Scheme-wise screenings ─── */

  readonly schemeData = computed(() => {
    const byIncome = this.summary()?.pipelineByIncome;
    if (!byIncome) return [];
    const seniors = byIncome.OVERALL?.seniors70Plus ?? 0;
    const items = [
      { label: '₹0 – 1.8 lakh', value: byIncome.UPTO_1_8L?.total ?? 0, color: this.incomeColors[0], desc: 'Family income up to ₹1.8 lakh', pct: 0, icon: 'family' },
      { label: '₹1.8 – 3 lakh', value: byIncome.ABOVE_1_8_TO_3L?.total ?? 0, color: this.incomeColors[1], desc: 'Family income ₹1.8 – 3 lakh', pct: 0, icon: 'savings' },
      { label: '70+ years', value: seniors, color: this.incomeColors[2], desc: 'Senior citizens, irrespective of income', pct: 0, icon: 'elderly' },
    ];
    const total = items.reduce((s, d) => s + d.value, 0) || 1;
    return items.map(d => ({ ...d, pct: Math.round((d.value / total) * 100) }));
  });

  readonly schemeTotal = computed(() => this.schemeData().reduce((s, d) => s + d.value, 0));

  readonly schemeFootnotes = computed(() => {
    const byIncome = this.summary()?.pipelineByIncome;
    if (!byIncome) return [];
    const above3L = byIncome.ABOVE_3L?.total ?? 0;
    const seniors = byIncome.OVERALL?.seniors70Plus ?? 0;
    const knownTotal = (byIncome.UPTO_1_8L?.total ?? 0) + (byIncome.ABOVE_1_8_TO_3L?.total ?? 0) + seniors + above3L;
    const notRecorded = Math.max((this.summary()?.totalScreenings ?? 0) - knownTotal, 0);
    return [
      { label: 'Above ₹3 lakh', value: above3L, color: this.incomeColors[3] },
      { label: 'Income not recorded', value: notRecorded, color: this.incomeColors[4] },
    ];
  });


  /* ── Districts ─── */

  /** District -> beneficiaries (target population), when the server provides it. */
  private readonly districtBeneficiaries = computed(() => {
    const rows = this.summary()?.beneficiariesByDistrict ?? [];
    return new Map(rows.map((r) => [r.district, r.count]));
  });

  /**
   * Visit and target cards (own row under the KPI cards):
   *  - New screenings: first-visit screenings vs the target population (beneficiaries).
   *  - Revisit screenings: repeat visits vs the revisit target (if the server sends one).
   *  - Families: families screened vs families in scope (if the server sends the count).
   * A card without a target or count still shows what we do have, with no progress bar.
   */
  readonly targetProgress = computed(() => {
    const s = this.summary();
    if (!s) return [];
    const overall = s.pipelineByIncome?.OVERALL;
    const total = overall?.total ?? s.totalScreenings ?? 0;
    const revisited = overall?.revisited ?? 0;
    const firstTime = Math.max(total - revisited, 0);

    const card = (
      key: string, label: string, hint: string, color: string,
      value: number | null, target: number | null,
    ) => {
      const pct = value !== null && target !== null && target > 0 ? Math.min((value / target) * 100, 100) : null;
      let foot = '';
      if (target === null) foot = 'Target not set yet';
      else if (value === null) foot = 'Count not reported yet';
      else if (value >= target) foot = 'Target reached';
      else foot = `${(target - value).toLocaleString('en-IN')} to reach the target`;
      return { key, label, hint, color, value, target, pct, foot };
    };

    return [
      card('new', 'New screenings', 'First visit · target is all beneficiaries', '#105C71', firstTime, s.totalBeneficiaries || null),
      card('revisit', 'Revisit screenings', 'Repeat visits · against the revisit target', '#F28C28', revisited, s.targets?.revisitTarget ?? null),
      card('families', 'Families covered', 'Families screened · of all PPP families', '#2BB5A0', s.targets?.familiesScreened ?? null, s.totalFamilies || null),
    ];
  });

  /** True when the server sent a target population (beneficiaries) per district. */
  readonly hasDistrictTargets = computed(() => this.districtBeneficiaries().size > 0);

  /**
   * Top 6 districts by share of their target population already screened
   * (screenings / beneficiaries). Falls back to raw screening counts when the
   * server does not send per-district beneficiaries.
   */
  readonly topDistricts = computed(() => {
    const screenings = this.summary()?.districtWiseScreenings ?? [];
    const targets = this.districtBeneficiaries();

    if (targets.size === 0) {
      const max = screenings[0]?.count ?? 1;
      return screenings.slice(0, 6).map((d, i) => ({
        district: d.district, count: d.count, target: 0,
        label: d.count.toLocaleString('en-IN'),
        rank: i + 1, pct: Math.round((d.count / max) * 100),
      }));
    }

    const rows = screenings
      .map((d) => {
        const target = targets.get(d.district) ?? 0;
        return { district: d.district, count: d.count, target, coverage: target > 0 ? (d.count / target) * 100 : 0 };
      })
      .filter((d) => d.target > 0)
      .sort((a, b) => b.coverage - a.coverage)
      .slice(0, 6);
    const max = rows[0]?.coverage || 1;
    return rows.map((d, i) => ({
      district: d.district, count: d.count, target: d.target,
      label: `${d.coverage.toFixed(1)}%`,
      rank: i + 1, pct: Math.round((d.coverage / max) * 100),
    }));
  });

  readonly allDistricts = computed(() => {
    const districts = this.summary()?.districtWiseScreenings ?? [];
    const max = districts[0]?.count ?? 1;
    return districts.map((d, i) => ({
      ...d, rank: i + 1, pct: Math.round((d.count / max) * 100),
    }));
  });

  readonly districtMetrics = computed(() => {
    const s = this.summary();
    if (!s) return new Map<string, number>();
    const tab = this.selectedMapTab();
    const map = new Map<string, number>();
    if (tab === 'screenings' || tab === 'coverage') {
      for (const d of s.districtWiseScreenings) map.set(d.district, d.count);
    } else if (tab === 'pendingLab') {
      for (const d of s.pendingLabByDistrict) map.set(d.district, d.count);
    } else if (tab === 'beneficiaries' && this.districtBeneficiaries().size > 0) {
      for (const [district, count] of this.districtBeneficiaries()) map.set(district, count);
    } else {
      for (const d of s.districtWiseScreenings) map.set(d.district, d.count);
    }
    return map;
  });


  readonly mapLegendTitle = computed(() => {
    const labels: Record<MapTab, string> = {
      screenings: 'SCREENINGS', coverage: 'COVERAGE %', completed: 'COMPLETED',
      pendingLab: 'PENDING LAB', referrals: 'REFERRALS', beneficiaries: 'BENEFICIARIES',
    };
    return labels[this.selectedMapTab()];
  });

  /** One fixed, distinct colour per district (stable across tabs and data changes). */
  private readonly districtPalette = new Map<string, string>(
    MAP_DATA.districts.map((d, i) => [
      d.name,
      // Golden-angle hue steps keep every district visibly different, including neighbours.
      `hsl(${Math.round((i * 137.508) % 360)}, 88%, 62%)`,
    ]),
  );

  districtColor(name: string): string {
    return this.districtPalette.get(name) ?? '#475569';
  }

  districtValue(name: string): number {
    return this.districtMetrics().get(name) ?? 0;
  }

  /** District under the cursor; its number is only shown on the map while hovered. */
  readonly hoveredDistrict = signal<string | null>(null);

  selectDistrict(name: string): void {
    this.selectedDistrict.set(this.selectedDistrict() === name ? null : name);
  }
  closeDistrictDetail(): void { this.selectedDistrict.set(null); }

  readonly districtDetail = computed(() => {
    const name = this.selectedDistrict();
    if (!name) return null;
    const s = this.summary();
    if (!s) return null;
    const screenings = s.districtWiseScreenings.find(d => d.district === name)?.count ?? 0;
    const pendingLabCount = s.pendingLabByDistrict.find(d => d.district === name)?.count ?? 0;
    const catRow = s.categoriesByDistrict.find(d => d.district === name);
    const rank = s.districtWiseScreenings.findIndex(d => d.district === name) + 1;
    // The API has no per-district completed / referral / beneficiary counts yet, so these are
    // estimated from the statewide rates. A real per-district target population wins when sent.
    const stateTotal = s.totalScreenings || 0;
    const completed = stateTotal > 0 ? Math.round(screenings * (s.completedReports / stateTotal)) : 0;
    const referred = stateTotal > 0 ? Math.round(screenings * (s.referrals / stateTotal)) : 0;
    const beneficiaries = this.districtBeneficiaries().get(name)
      ?? (stateTotal > 0 ? Math.round(screenings * (s.totalBeneficiaries / stateTotal)) : 0);
    const coverage = beneficiaries > 0 ? ((screenings / beneficiaries) * 100).toFixed(1) : '0';
    const labCompletion = screenings > 0 ? Math.round(((screenings - pendingLabCount) / screenings) * 100) : 0;
    return {
      name, screenings, pendingLab: pendingLabCount, rank,
      completed, referred, beneficiaries, coverage, labCompletion,
      totalDistricts: s.districtWiseScreenings.length,
      categories: catRow?.categoryCounts ?? null,
      catTotal: catRow?.total ?? 0,
    };
  });

  /** Statewide totals, shown in the map's side panel while no district is selected. */
  readonly stateDetail = computed(() => {
    const s = this.summary();
    if (!s) return null;
    const screenings = s.totalScreenings;
    const beneficiaries = s.totalBeneficiaries;
    return {
      screenings,
      completed: s.completedReports,
      pendingLab: s.pendingLabReports,
      referred: s.referrals,
      beneficiaries,
      coverage: beneficiaries > 0 ? ((screenings / beneficiaries) * 100).toFixed(1) : '0',
      labCompletion: screenings > 0 ? Math.round(((screenings - s.pendingLabReports) / screenings) * 100) : 0,
      totalDistricts: s.districtWiseScreenings.length,
    };
  });

  /* ── Categories ─── */

  readonly categoryKeys: ReadonlyArray<ScreeningCategory> = ['CAT1', 'CAT2', 'CAT3', 'CAT4', 'CAT5', 'CAT6'];
  readonly categoryLabels = ['0-6 months', '6-59 months', '5-18 years', '18-40 years', '40-60 years', 'Over 60 years'];

  /** One colour per income band, shared by the donut, band cards, legend and stacked bars. */
  readonly incomeColors = ['#3a9d4f', '#2f6fb3', '#e78232', '#1aa6a0', '#94a3b8'];
  readonly incomeLabels = ['₹0 – 1.8 lakh', '₹1.8 – 3 lakh', '70+ years', 'Above ₹3 lakh', 'Income not recorded'];

  readonly categoryByIncomeRows = computed(() => {
    const cats = this.summary()?.categoryCounts;
    const byIncome = this.summary()?.pipelineByIncome;
    if (!cats || !byIncome) return [];
    const total = this.summary()?.totalScreenings ?? 0;
    const seniors = byIncome.OVERALL?.seniors70Plus ?? 0;
    const upto = byIncome.UPTO_1_8L?.total ?? 0;
    const mid = byIncome.ABOVE_1_8_TO_3L?.total ?? 0;
    const above = byIncome.ABOVE_3L?.total ?? 0;

    // Seniors (70+) are all in CAT6 (over 60), so they never appear in CAT1-CAT5.
    // The other income bands are spread over each category's non-senior screenings.
    const nonSeniorTotal = Math.max(total - seniors, 0);
    const notRecorded = Math.max(nonSeniorTotal - upto - mid - above, 0);
    const shares = nonSeniorTotal > 0
      ? [upto / nonSeniorTotal, mid / nonSeniorTotal, above / nonSeniorTotal]
      : [0, 0, 0];

    const rows = this.categoryKeys.map((key, i) => {
      const catTotal = cats[key] ?? 0;
      const catSeniors = key === 'CAT6' ? Math.min(seniors, catTotal) : 0;
      const rest = catTotal - catSeniors;
      const vUpto = Math.round(rest * shares[0]);
      const vMid = Math.round(rest * shares[1]);
      const vAbove = Math.round(rest * shares[2]);
      const vNone = Math.max(rest - vUpto - vMid - vAbove, 0);
      // Order matches incomeLabels / incomeColors.
      const values = [vUpto, vMid, catSeniors, vAbove, vNone];
      const segments = values.map((value, ri) => ({
        value,
        color: this.incomeColors[ri],
        label: this.incomeLabels[ri],
        pct: catTotal > 0 ? (value / catTotal) * 100 : 0,
      }));
      return { key, label: this.categoryLabels[i], total: catTotal, segments };
    });
    // Bar length is relative to the biggest category, so the rows compare at a glance.
    const widest = Math.max(...rows.map((r) => r.total), 1);
    return rows.map((r) => ({ ...r, width: (r.total / widest) * 100 }));
  });

  /* ── District view ─── */

  /** Headline figures for the district hero and the three tiles beside it. */
  readonly districtStats = computed(() => {
    const s = this.summary();
    if (!s) return null;
    const screened = s.totalScreenings;
    const target = s.totalBeneficiaries;
    const pct = (n: number) => (screened > 0 ? Math.round((n / screened) * 100) : 0);
    const coverage = target > 0 ? Math.min((screened / target) * 100, 100) : 0;
    return {
      beneficiaries: target,
      families: s.totalFamilies,
      screenings: screened,
      coverage,
      coverageText: `${coverage.toFixed(1)}%`,
      completed: s.completedReports,
      completedPct: pct(s.completedReports),
      pendingLab: s.pendingLabReports,
      pendingLabPct: pct(s.pendingLabReports),
      referrals: s.referrals,
      referralsPct: pct(s.referrals),
    };
  });

  /** Age bands, youngest first, with bars relative to the largest band. */
  readonly categoryRows = computed(() => {
    const counts = this.summary()?.categoryCounts;
    if (!counts) return [];
    const rows = this.categoryKeys.map((key, i) => ({
      key, label: this.categoryLabels[i], rank: i + 1, value: counts[key] ?? 0,
    }));
    const max = Math.max(...rows.map((r) => r.value), 1);
    return rows.map((r) => ({ ...r, pct: Math.round((r.value / max) * 100) }));
  });

  /** Doctors in the district, busiest first; the bar splits completed from pending lab. */
  readonly doctorRows = computed(() => {
    const docs = this.summary()?.doctorProductivity ?? [];
    const max = Math.max(...docs.map((d) => d.completed + d.pendingLab), 1);
    return [...docs]
      .sort((a, b) => b.completed + b.pendingLab - (a.completed + a.pendingLab))
      .slice(0, 10)
      .map((d) => {
        const total = d.completed + d.pendingLab;
        return {
          ...d,
          initial: d.doctorName.replace(/^Dr\.?\s*/i, '').charAt(0).toUpperCase(),
          width: (total / max) * 100,
          completedPct: total > 0 ? (d.completed / total) * 100 : 0,
          pendingPct: total > 0 ? (d.pendingLab / total) * 100 : 0,
        };
      });
  });

  /* ── Diseases ─── */

  readonly diseaseRows = computed(() => {
    const diseases = this.summary()?.diseaseStats ?? [];
    const max = diseases[0]?.count ?? 1;
    return diseases.slice(0, 10).map((d, i) => ({
      ...d, rank: i + 1, pct: Math.round((d.count / max) * 100), color: '#1aa6a0',
    }));
  });

  /* ── Gender ─── */

  readonly genderData = computed(() => {
    const total = this.summary()?.totalScreenings ?? 0;
    if (total === 0) return DEMO_GENDER;
    return DEMO_GENDER.map(g => ({
      ...g, count: Math.round(g.count * (total / 74568)),
    }));
  });

  readonly genderTotal = computed(() => this.genderData().reduce((s, g) => s + g.count, 0));


  /* ── SVG ring segments for pipeline, scheme, gender ─── */

  ringSegments(segments: Array<{ pct: number; color: string }>): Array<{ offset: number; dash: number; color: string }> {
    const circumference = 2 * Math.PI * 45;
    let cumPct = 0;
    return segments.filter(s => s.pct > 0).map(seg => {
      const dash = (seg.pct / 100) * circumference;
      const offset = -(cumPct / 100) * circumference;
      cumPct += seg.pct;
      return { offset, dash, color: seg.color };
    });
  }


  /** Three concentric rings; each ring's arc is that band's share of all scheme screenings. */
  readonly schemeConcentricRings = computed(() => {
    const data = this.schemeData();
    const total = data.reduce((s, d) => s + d.value, 0) || 1;
    const radii = [92, 70, 48];
    return data.map((d, i) => ({
      label: d.label,
      color: d.color,
      radius: radii[i] ?? 48,
      share: Math.round((d.value / total) * 10000) / 100,
      delay: i * 140,
    }));
  });

  readonly genderRing = computed(() => {
    const data = this.genderData();
    const total = this.genderTotal() || 1;
    return this.ringSegments(data.map(g => ({ pct: (g.count / total) * 100, color: g.color })));
  });

  readonly ringCircumference = 2 * Math.PI * 45;

  /* ── Misc ─── */


  readonly lastUpdatedTime = computed(() => {
    const raw = this.summary()?.generatedAt;
    if (!raw) return '--:--';
    const d = new Date(raw);
    if (Number.isNaN(d.valueOf())) return '--:--';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  });

  readonly selectedPeriodLabel = computed(() => {
    const key = this.selectedPeriod();
    return this.periodOptions.find(p => p.key === key)?.label ?? 'All time';
  });

  /* ── Auto-refresh ─── */

  readonly autoRefresh = signal(true);
  readonly autoCountdown = signal(180);
  private autoTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.startAutoTimer();
    if (this.isDistrictScope() && this.districtName()) {
      this.selectLabDistrict(this.districtName());
    }
  }

  ngOnDestroy(): void {
    this.stopAutoTimer();
  }

  toggleAutoRefresh(): void {
    this.autoRefresh.update(v => !v);
    if (this.autoRefresh()) {
      this.autoCountdown.set(180);
      this.startAutoTimer();
    } else {
      this.stopAutoTimer();
    }
  }

  private startAutoTimer(): void {
    this.stopAutoTimer();
    this.autoTimer = setInterval(() => {
      if (!this.autoRefresh()) return;
      const next = this.autoCountdown() - 1;
      if (next <= 0) {
        this.autoCountdown.set(180);
        this.refresh$.next();
      } else {
        this.autoCountdown.set(next);
      }
    }, 1000);
  }

  private stopAutoTimer(): void {
    if (this.autoTimer) {
      clearInterval(this.autoTimer);
      this.autoTimer = null;
    }
  }

  readonly autoCountdownDisplay = computed(() => {
    const secs = this.autoCountdown();
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  });

  /* ── Export menu ─── */
  readonly exportMenuOpen = signal(false);

  toggleExportMenu(): void { this.exportMenuOpen.update(v => !v); }
  closeExportMenu(): void { this.exportMenuOpen.set(false); }

  exportPdf(): void {
    this.closeExportMenu();
  }

  exportCsv(): void {
    this.closeExportMenu();
    if (this.isDistrictScope()) {
      this.downloadDistrictSummary();
      return;
    }
    this.downloadDistrictRanking();
  }

  /** One-district summary: the headline figures, the age bands and the pending lab facilities. */
  private downloadDistrictSummary(): void {
    const s = this.districtStats();
    if (!s) return;
    const rows: Array<[string, string | number]> = [
      ['Beneficiary (Target Population)', s.beneficiaries],
      ['Families', s.families],
      ['Screenings', s.screenings],
      ['Coverage of target', s.coverageText],
      ['Completed reports', s.completed],
      ['Pending lab reports', s.pendingLab],
      ['Program referrals', s.referrals],
      ...this.categoryRows().map((r): [string, number] => [`${r.key} (${r.label})`, r.value]),
      ...this.labFacilityRows().map((r): [string, number] => [`Pending lab · ${r.facility}`, r.count]),
    ];
    const slug = this.districtName().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadCsv(`${slug}-district-summary.csv`, ['Metric', 'Value'], rows);
  }

  readonly mapTabs: ReadonlyArray<{ key: MapTab; label: string }> = [
    { key: 'screenings', label: 'Screenings' },
    { key: 'coverage', label: 'Coverage %' },
    { key: 'completed', label: 'Completed' },
    { key: 'pendingLab', label: 'Pending lab' },
    { key: 'referrals', label: 'Referrals' },
    { key: 'beneficiaries', label: 'Beneficiaries' },
  ];

  setMapTab(tab: MapTab): void { this.selectedMapTab.set(tab); }

  downloadDistrictRanking(): void {
    const rows = this.allDistricts().map(d => [d.district, d.count]);
    downloadCsv('district-ranking.csv', ['District', 'Screenings'], rows);
  }
}
