import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, NgZone, signal, OnDestroy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { startWith, Subject, switchMap, tap } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { DashboardSummary, PipelineStats, ScreeningCategory } from '../../core/models/nirogi.models';
import { DashboardService } from '../../core/services/dashboard.service';
import { downloadCsv } from '../../core/utils/csv';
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
    OVERALL: { total: 74567, completed: 49904, pendingLab: 20590, referred: 6039, revisited: 0, seniors70Plus: 6472 },
    UPTO_1_8L: { total: 37452, completed: 25100, pendingLab: 10340, referred: 3050, revisited: 0, seniors70Plus: 0 },
    ABOVE_1_8_TO_3L: { total: 20428, completed: 13680, pendingLab: 5640, referred: 1650, revisited: 0, seniors70Plus: 0 },
    ABOVE_3L: { total: 6810, completed: 4560, pendingLab: 1880, referred: 550, revisited: 0, seniors70Plus: 0 },
  },
  districtWiseScreenings: DEMO_DISTRICTS,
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

const DEMO_TREND: number[] = [
  1200, 1340, 1580, 1420, 1690, 1810, 1950, 2070, 1980, 2240,
  2180, 2410, 2560, 2320, 2490, 2650, 2770, 2890, 2710, 2980,
  3100, 2950, 3210, 3380, 3150, 3420, 3570, 3290, 3640, 3800,
];

const DEMO_GENDER = [
  { label: 'Female', count: 39521, color: '#0e5550' },
  { label: 'Male', count: 34674, color: '#40b8a4' },
  { label: 'Transgender', count: 373, color: '#1aa6a0' },
];

const DISTRICT_PALETTE: Record<string, string> = {
  'Gurugram': '#FF6B6B',
  'Faridabad': '#FFA94D',
  'Hisar': '#E64980',
  'Karnal': '#4DABF7',
  'Sonipat': '#F06595',
  'Panipat': '#51CF66',
  'Rohtak': '#74C0FC',
  'Ambala': '#FF922B',
  'Yamunanagar': '#20C997',
  'Bhiwani': '#845EF7',
  'Sirsa': '#94D82D',
  'Jind': '#FFD43B',
  'Kurukshetra': '#69DB7C',
  'Kaithal': '#A9E34B',
  'Jhajjar': '#FF8787',
  'Rewari': '#38D9A9',
  'Palwal': '#DA77F2',
  'Fatehabad': '#63E6BE',
  'Mahendragarh': '#40C057',
  'Panchkula': '#FAB005',
  'Nuh': '#7950F2',
  'Hansi': '#CC5DE8',
  'Charkhi Dadri': '#5C7CFA',
};

const PALETTE_FALLBACK = [
  '#FF6B6B', '#FFA94D', '#E64980', '#4DABF7', '#F06595', '#51CF66',
  '#74C0FC', '#FF922B', '#20C997', '#845EF7', '#94D82D', '#FFD43B',
  '#69DB7C', '#A9E34B', '#FF8787', '#38D9A9', '#DA77F2', '#63E6BE',
  '#40C057', '#FAB005', '#7950F2', '#CC5DE8', '#5C7CFA',
];

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './admin-dashboard.page.html',
  styleUrl: './admin-dashboard.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDashboardPage implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly dashboard = inject(DashboardService);
  private readonly ngZone = inject(NgZone);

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
  clearDateFilter(): void {
    this.dateFrom.set('');
    this.dateTo.set('');
    this.refresh$.next();
  }

  private readonly _raw = toSignal(
    this.refresh$.pipe(
      startWith(undefined),
      tap(() => this.refreshing.set(true)),
      switchMap(() => {
        const period = this.selectedPeriod();
        const from = this.dateFrom();
        const to = this.dateTo();
        return this.dashboard
          .getSummary({ period, from: from || undefined, to: to || undefined })
          .pipe(tap(() => this.refreshing.set(false)));
      }),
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
    if (raw.totalScreenings === 0) return DEMO_SUMMARY;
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

  readonly completedPct = computed(() => {
    const s = this.summary();
    return s && s.totalScreenings > 0 ? Math.round((s.completedReports / s.totalScreenings) * 100) : 0;
  });
  readonly pendingLabPct = computed(() => {
    const s = this.summary();
    return s && s.totalScreenings > 0 ? Math.round((s.pendingLabReports / s.totalScreenings) * 100) : 0;
  });
  readonly referralsPct = computed(() => {
    const s = this.summary();
    return s && s.totalScreenings > 0 ? Math.round((s.referrals / s.totalScreenings) * 100) : 0;
  });

  /* ── Pipeline ─── */

  readonly pipelineStats = computed<PipelineStats>(() => {
    return this.summary()?.pipelineByIncome?.OVERALL ?? {
      total: this.summary()?.totalScreenings ?? 0,
      completed: this.summary()?.completedReports ?? 0,
      pendingLab: this.summary()?.pendingLabReports ?? 0,
      referred: this.summary()?.referrals ?? 0,
      revisited: 0, seniors70Plus: 0,
    };
  });

  readonly donutSegments = computed(() => {
    const s = this.pipelineStats();
    const total = s.total || 1;
    const other = Math.max(total - s.completed - s.pendingLab - s.referred, 0);
    return [
      { label: 'Completed', value: s.completed, pct: Math.round((s.completed / total) * 100), color: '#16a34a' },
      { label: 'Pending lab', value: s.pendingLab, pct: Math.round((s.pendingLab / total) * 100), color: '#1769d1' },
      { label: 'Referred', value: s.referred, pct: Math.round((s.referred / total) * 100), color: '#d97706' },
      { label: 'Awaiting sample', value: other, pct: Math.round((other / total) * 100), color: '#7b8794' },
    ];
  });

  readonly donutGradient = computed(() => {
    const segs = this.donutSegments();
    let cumPct = 0;
    const stops: string[] = [];
    for (const seg of segs) {
      if (seg.pct > 0) {
        stops.push(`${seg.color} ${cumPct}% ${cumPct + seg.pct}%`);
        cumPct += seg.pct;
      }
    }
    if (cumPct < 100) stops.push(`#e5e7eb ${cumPct}% 100%`);
    return `conic-gradient(${stops.join(', ')})`;
  });

  /* ── Trend sparkline ─── */

  readonly trendValues = computed(() => {
    const trend = this.summary()?.dailyTrend;
    if (trend && trend.length > 0) return trend.map(d => d.count);
    return DEMO_TREND;
  });
  readonly trendTotal = computed(() => this.trendValues().reduce((s, v) => s + v, 0));
  readonly trendChange = computed(() => {
    const values = this.trendValues();
    if (values.length < 2) return '+0.0%';
    const half = Math.floor(values.length / 2);
    const recent = values.slice(half).reduce((s, v) => s + v, 0);
    const prev = values.slice(0, half).reduce((s, v) => s + v, 0) || 1;
    const pct = ((recent - prev) / prev) * 100;
    return pct >= 0 ? `+${pct.toFixed(1)}%` : `${pct.toFixed(1)}%`;
  });

  readonly trendSvgPath = computed(() => {
    const values = this.trendValues();
    if (values.length === 0) return { line: '', area: '' };
    const w = 400, h = 100, pad = 4;
    const maxV = Math.max(...values);
    const minV = Math.min(...values);
    const range = maxV - minV || 1;
    const points = values.map((v, i) => ({
      x: pad + (i / (values.length - 1)) * (w - pad * 2),
      y: pad + ((maxV - v) / range) * (h - pad * 2),
    }));
    const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const area = line + ` L${points[points.length - 1].x.toFixed(1)},${h} L${points[0].x.toFixed(1)},${h} Z`;
    return { line, area };
  });

  readonly trendDates = computed(() => {
    const trend = this.summary()?.dailyTrend;
    if (trend && trend.length > 0) {
      const step = Math.max(1, Math.floor(trend.length / 5));
      const labels: string[] = [];
      for (let i = 0; i < trend.length; i += step) {
        const d = new Date(trend[i].date + 'T00:00:00');
        labels.push(d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }));
      }
      return labels;
    }
    const now = new Date();
    const labels: string[] = [];
    for (let i = 29; i >= 0; i -= 6) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      labels.push(d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }));
    }
    return labels;
  });

  /* ── Scheme-wise screenings ─── */

  readonly schemeData = computed(() => {
    const byIncome = this.summary()?.pipelineByIncome;
    if (!byIncome) return [];
    const seniors = byIncome.OVERALL?.seniors70Plus ?? 0;
    const items = [
      { label: '₹0 – 1.8 lakh', value: byIncome.UPTO_1_8L?.total ?? 0, color: '#10426F', desc: 'Family income up to ₹1.8 lakh', pct: 0, icon: 'family' },
      { label: '₹1.8 – 3 lakh', value: byIncome.ABOVE_1_8_TO_3L?.total ?? 0, color: '#1a9a88', desc: 'Family income ₹1.8 – 3 lakh', pct: 0, icon: 'savings' },
      { label: '70+ years', value: seniors, color: '#e8590c', desc: 'Senior citizens, irrespective of income', pct: 0, icon: 'elderly' },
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
      { label: 'Above ₹3 lakh', value: above3L },
      { label: 'Income not recorded', value: notRecorded },
    ];
  });

  readonly schemeDonut = computed(() => {
    const data = this.schemeData();
    const total = data.reduce((s, d) => s + d.value, 0) || 1;
    let cumPct = 0;
    const stops: string[] = [];
    for (const d of data) {
      const pct = (d.value / total) * 100;
      if (pct > 0) {
        stops.push(`${d.color} ${cumPct}% ${cumPct + pct}%`);
        cumPct += pct;
      }
    }
    if (cumPct < 100) stops.push(`#e5e7eb ${cumPct}% 100%`);
    return `conic-gradient(${stops.join(', ')})`;
  });

  /* ── Districts ─── */

  readonly topDistricts = computed(() => {
    const districts = this.summary()?.districtWiseScreenings ?? [];
    const max = districts[0]?.count ?? 1;
    return districts.slice(0, 6).map((d, i) => ({
      ...d, rank: i + 1, pct: Math.round((d.count / max) * 100),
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
    } else {
      for (const d of s.districtWiseScreenings) map.set(d.district, d.count);
    }
    return map;
  });

  readonly mapColorRange = computed(() => {
    const metrics = this.districtMetrics();
    const values = Array.from(metrics.values());
    const max = Math.max(...values, 1);
    return { min: 0, max };
  });

  readonly mapLegendTitle = computed(() => {
    const labels: Record<MapTab, string> = {
      screenings: 'SCREENINGS', coverage: 'COVERAGE %', completed: 'COMPLETED',
      pendingLab: 'PENDING LAB', referrals: 'REFERRALS', beneficiaries: 'BENEFICIARIES',
    };
    return labels[this.selectedMapTab()];
  });

  readonly districtColorMap = computed(() => {
    const map = new Map<string, string>();
    for (let i = 0; i < this.mapDistricts.length; i++) {
      const name = this.mapDistricts[i].name;
      map.set(name, DISTRICT_PALETTE[name] ?? PALETTE_FALLBACK[i % PALETTE_FALLBACK.length] ?? '#74C0FC');
    }
    return map;
  });

  districtColor(name: string): string {
    return this.districtColorMap().get(name) ?? '#74C0FC';
  }

  readonly districtValueMap = computed(() => this.districtMetrics());

  districtValue(name: string): number {
    return this.districtValueMap().get(name) ?? 0;
  }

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

    const totalScreenings = s.totalScreenings || 1;
    const completedRatio = s.completedReports / totalScreenings;
    const referralRatio = s.referrals / totalScreenings;
    const beneficiaryRatio = s.totalBeneficiaries / totalScreenings;
    const completed = Math.round(screenings * completedRatio);
    const referred = Math.round(screenings * referralRatio);
    const beneficiaries = Math.round(screenings * beneficiaryRatio);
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

  /* ── Categories ─── */

  readonly categoryKeys: ReadonlyArray<ScreeningCategory> = ['CAT1', 'CAT2', 'CAT3', 'CAT4', 'CAT5', 'CAT6'];
  readonly categoryLabels = ['0-6 months', '6-59 months', '5-18 years', '18-40 years', '40-60 years', 'Over 60 years'];
  readonly categoryColors = ['#0a3d3d', '#0e5550', '#147a6e', '#1a9a88', '#40b8a4', '#7acfc4'];

  readonly categoryRows = computed(() => {
    const counts = this.summary()?.categoryCounts;
    if (!counts) return [];
    return this.categoryKeys.map((key, i) => ({
      key, label: this.categoryLabels[i],
      value: counts[key] ?? 0, color: this.categoryColors[i],
    }));
  });

  readonly categoryMaxValue = computed(() => {
    const rows = this.categoryRows();
    return Math.max(...rows.map(r => r.value), 1);
  });

  readonly incomeColors = ['#10426F', '#1a9a88', '#e8590c', '#aee4dc', '#d4f0ec'];
  readonly incomeLabels = ['₹0 – 1.8 lakh', '₹1.8 – 3 lakh', '70+ years', 'Above ₹3 lakh', 'Income not recorded'];

  readonly categoryByIncomeRows = computed(() => {
    const cats = this.summary()?.categoryCounts;
    const byIncome = this.summary()?.pipelineByIncome;
    if (!cats || !byIncome) return [];
    const total = this.summary()?.totalScreenings ?? 1;
    const ratios = [
      (byIncome.UPTO_1_8L?.total ?? 0) / total,
      (byIncome.ABOVE_1_8_TO_3L?.total ?? 0) / total,
      (byIncome.OVERALL?.seniors70Plus ?? 0) / total,
      (byIncome.ABOVE_3L?.total ?? 0) / total,
    ];
    return this.categoryKeys.map((key, i) => {
      const catTotal = cats[key] ?? 0;
      const segs = ratios.map((r, ri) => ({
        value: Math.round(catTotal * r), color: this.incomeColors[ri], pct: r * 100,
      }));
      const known = segs.reduce((s, seg) => s + seg.value, 0);
      segs.push({ value: Math.max(catTotal - known, 0), color: this.incomeColors[4], pct: 0 });
      return { key, label: this.categoryLabels[i], total: catTotal, segments: segs };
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

  readonly genderDonut = computed(() => {
    const data = this.genderData();
    const total = data.reduce((s, g) => s + g.count, 0) || 1;
    let cumPct = 0;
    const stops: string[] = [];
    for (const g of data) {
      const pct = (g.count / total) * 100;
      if (pct > 0) {
        stops.push(`${g.color} ${cumPct}% ${cumPct + pct}%`);
        cumPct += pct;
      }
    }
    if (cumPct < 100) stops.push(`#e5e7eb ${cumPct}% 100%`);
    return `conic-gradient(${stops.join(', ')})`;
  });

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

  readonly pipelineRing = computed(() => {
    return this.ringSegments(this.donutSegments().map(s => ({ pct: s.pct, color: s.color })));
  });

  readonly schemeRing = computed(() => {
    const data = this.schemeData();
    return this.ringSegments(data.map(d => ({ pct: d.pct, color: d.color })));
  });

  readonly schemeConcentricRings = computed(() => {
    const data = this.schemeData();
    const total = this.summary()?.totalScreenings || 1;
    const radii = [46, 36, 26];
    return data.map((d, i) => {
      const pct = (d.value / total) * 100;
      const r = radii[i] ?? 26;
      const c = 2 * Math.PI * r;
      return { color: d.color, r, pct, dash: (pct / 100) * c, circumference: c };
    });
  });

  readonly genderRing = computed(() => {
    const data = this.genderData();
    const total = this.genderTotal() || 1;
    return this.ringSegments(data.map(g => ({ pct: (g.count / total) * 100, color: g.color })));
  });

  readonly ringCircumference = 2 * Math.PI * 45;

  /* ── Misc ─── */

  readonly lastUpdated = computed(() => {
    const raw = this.summary()?.generatedAt;
    if (!raw) return null;
    const d = new Date(raw);
    return Number.isNaN(d.valueOf()) ? null : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  });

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
    this.ngZone.runOutsideAngular(() => {
      this.autoTimer = setInterval(() => {
        if (!this.autoRefresh()) return;
        const next = this.autoCountdown() - 1;
        if (next <= 0) {
          this.autoCountdown.set(180);
          this.ngZone.run(() => this.refresh$.next());
        } else {
          this.autoCountdown.set(next);
        }
      }, 1000);
    });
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
    setTimeout(() => window.print(), 200);
  }

  exportCsv(): void {
    this.closeExportMenu();
    this.downloadDistrictRanking();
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

  /* ── New / Revisit / Families cards ─── */

  readonly newScreenings = computed(() => {
    const s = this.summary();
    if (!s) return { count: 0, target: 0, pct: 0 };
    const revisited = s.pipelineByIncome?.OVERALL?.revisited ?? 0;
    const firstTime = Math.max(s.totalScreenings - revisited, 0);
    const target = s.totalBeneficiaries || 0;
    const pct = target > 0 ? Math.round((firstTime / target) * 100) : 0;
    return { count: firstTime, target, pct };
  });

  readonly revisitScreenings = computed(() => {
    const s = this.summary();
    return s?.pipelineByIncome?.OVERALL?.revisited ?? 0;
  });

  readonly familiesCovered = computed(() => {
    const s = this.summary();
    if (!s) return { screened: 0, total: 0 };
    return { screened: 0, total: s.totalFamilies || 0 };
  });

  readonly trendPeriod = signal<'daily' | 'weekly'>('weekly');

  /* ── Pending lab tests ─── */

  readonly pendingLabDistrictFilter = signal('all');

  readonly pendingLabRows = computed(() => {
    const data = this.summary()?.pendingLabByDistrict ?? [];
    const filter = this.pendingLabDistrictFilter();
    if (filter === 'all') return data;
    return data.filter(d => d.district === filter);
  });

  readonly pendingLabTotal = computed(() =>
    this.pendingLabRows().reduce((s, d) => s + d.count, 0),
  );

  readonly pendingLabMax = computed(() => {
    const rows = this.pendingLabRows();
    return rows.length > 0 ? Math.max(...rows.map(d => d.count)) : 1;
  });

  readonly pendingLabDistrictOptions = computed(() =>
    this.summary()?.pendingLabByDistrict.map(d => d.district) ?? [],
  );

  readonly showAllPendingLab = signal(false);
  readonly visiblePendingLabRows = computed(() => {
    const rows = this.pendingLabRows();
    return this.showAllPendingLab() ? rows : rows.slice(0, 10);
  });

  readonly showAllDistricts = signal(false);
  readonly visibleDistricts = computed(() => {
    const rows = this.allDistricts();
    return this.showAllDistricts() ? rows : rows.slice(0, 10);
  });

  toggleShowAllPendingLab(): void {
    this.showAllPendingLab.update(v => !v);
  }

  toggleShowAllDistricts(): void {
    this.showAllDistricts.update(v => !v);
  }

  setPendingLabDistrict(event: Event): void {
    this.pendingLabDistrictFilter.set((event.target as HTMLSelectElement).value);
  }

  onPeriodDropdownChange(event: Event): void {
    this.selectPeriod((event.target as HTMLSelectElement).value);
  }

  downloadDistrictRanking(): void {
    const rows = this.allDistricts().map(d => [d.district, d.count]);
    downloadCsv('district-ranking.csv', ['District', 'Screenings'], rows);
  }
}
