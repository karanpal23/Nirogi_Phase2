import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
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

const DEMO_TREND = [
  1050, 980, 1120, 1200, 1060, 1250, 1300, 1100, 950, 1150,
  1220, 1080, 1350, 1200, 1180, 1250, 1320, 1150, 980, 1200,
  1250, 1300, 1380, 1200, 1150, 1280, 1320, 1100, 1180, 1253,
];

const DEMO_GENDER = [
  { label: 'Female', count: 39521, color: '#124a7c' },
  { label: 'Male', count: 34674, color: '#e07040' },
  { label: 'Transgender', count: 373, color: '#1aa6a0' },
];

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './admin-dashboard.page.html',
  styleUrl: './admin-dashboard.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDashboardPage {
  private readonly auth = inject(AuthService);
  private readonly dashboard = inject(DashboardService);

  readonly mapViewBox = MAP_DATA.viewBox;
  readonly mapDistricts = MAP_DATA.districts;
  readonly mapLabels = MAP_DATA.labels;

  readonly selectedMapTab = signal<MapTab>('screenings');
  readonly selectedDistrict = signal<string | null>(null);
  readonly refreshing = signal(false);
  private readonly refresh$ = new Subject<void>();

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

  readonly trendValues = computed(() => DEMO_TREND);
  readonly trendTotal = computed(() => this.trendValues().reduce((s, v) => s + v, 0));
  readonly trendChange = computed(() => {
    const total = this.trendTotal();
    const prev = 31711;
    const pct = ((total - prev) / prev) * 100;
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
      { label: '₹0 – 1.8 lakh', value: byIncome.UPTO_1_8L?.total ?? 0, color: '#1aa6a0', desc: 'Family income up to ₹1.8 lakh', pct: 0 },
      { label: '₹1.8 – 3 lakh', value: byIncome.ABOVE_1_8_TO_3L?.total ?? 0, color: '#e07040', desc: 'Family income ₹1.8 – 3 lakh', pct: 0 },
      { label: '70+ years', value: seniors, color: '#124a7c', desc: 'Senior citizens, irrespective of income', pct: 0 },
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

  districtColor(name: string): string {
    const metrics = this.districtMetrics();
    const range = this.mapColorRange();
    const value = metrics.get(name) ?? 0;
    const ratio = range.max > 0 ? value / range.max : 0;
    const r = Math.round(214 - ratio * (214 - 13));
    const g = Math.round(245 - ratio * (245 - 90));
    const b = Math.round(242 - ratio * (242 - 82));
    return `rgb(${r}, ${g}, ${b})`;
  }

  districtValue(name: string): number {
    return this.districtMetrics().get(name) ?? 0;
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
    const completed = Math.round(screenings * 0.66);
    const referred = Math.round(screenings * 0.08);
    const beneficiaries = Math.round(screenings * 6.05);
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
  readonly categoryColors = ['#2f7a3d', '#5aa64a', '#c48a1b', '#124a7c', '#a13a1a', '#5b2c85'];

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

  readonly incomeColors = ['#1aa6a0', '#e07040', '#124a7c', '#0b2a4a', '#9ca3af'];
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

  /* ── Misc ─── */

  readonly lastUpdated = computed(() => {
    const raw = this.summary()?.generatedAt;
    if (!raw) return null;
    const d = new Date(raw);
    return Number.isNaN(d.valueOf()) ? null : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  });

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
