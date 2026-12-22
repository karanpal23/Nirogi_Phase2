import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, of } from 'rxjs';

import { apiUrl } from '../http/api-url';
import { DashboardSummary, PendingLabWindow, PipelineStats } from '../models/nirogi.models';

const EMPTY_PIPELINE = (): PipelineStats => ({
  total: 0,
  completed: 0,
  pendingLab: 0,
  referred: 0,
  revisited: 0,
  seniors70Plus: 0,
});

const EMPTY_SUMMARY: DashboardSummary = {
  totalScreenings: 0,
  pendingLabReports: 0,
  completedReports: 0,
  referrals: 0,
  totalBeneficiaries: 0,
  totalFamilies: 0,
  categoryCounts: { CAT1: 0, CAT2: 0, CAT3: 0, CAT4: 0, CAT5: 0, CAT6: 0 },
  pipelineByIncome: {
    OVERALL: EMPTY_PIPELINE(),
    UPTO_1_8L: EMPTY_PIPELINE(),
    ABOVE_1_8_TO_3L: EMPTY_PIPELINE(),
    ABOVE_3L: EMPTY_PIPELINE(),
  },
  districtWiseScreenings: [],
  categoriesByDistrict: [],
  pendingLabByDistrict: [],
  diseaseStats: [],
  doctorProductivity: [],
  generatedAt: new Date().toISOString(),
};

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);

  getSummary(filters?: { period?: string; from?: string; to?: string }): Observable<DashboardSummary> {
    let params = new HttpParams();
    if (filters?.period && filters.period !== 'all') {
      params = params.set('period', filters.period);
    }
    if (filters?.from) params = params.set('from', filters.from);
    if (filters?.to) params = params.set('to', filters.to);
    return this.http
      .get<DashboardSummary>(apiUrl('/dashboard/summary'), { params })
      .pipe(catchError(() => of(EMPTY_SUMMARY)));
  }

  /**
   * Screening counts over time for a longer window than the summary's 30-day
   * `dailyTrend` (used for the yearly view). Returns `null` when the server cannot
   * provide it, so the UI can say so instead of showing made-up numbers.
   */
  getScreeningTrend(period: 'YEAR'): Observable<Array<{ date: string; count: number }> | null> {
    const params = new HttpParams().set('period', period);
    return this.http
      .get<Array<{ date: string; count: number }>>(apiUrl('/dashboard/screening-trend'), { params })
      .pipe(catchError(() => of(null)));
  }

  /**
   * Pending-lab screening counts per facility inside one district. Returns `null`
   * when the server cannot provide it, so the UI can say so instead of guessing.
   */
  getPendingLabByFacility(
    district: string,
  ): Observable<Array<{ facility: string; count: number }> | null> {
    const params = new HttpParams().set('district', district);
    return this.http
      .get<Array<{ facility: string; count: number }>>(
        apiUrl('/dashboard/pending-lab-by-facility'),
        { params },
      )
      .pipe(catchError(() => of(null)));
  }

  /**
   * Pending-lab screening counts per district for the requested window. Kept out
   * of the summary so the chip filter can swap windows without invalidating anything.
   */
  getPendingLabByDistrict(
    window: PendingLabWindow,
  ): Observable<Array<{ district: string; count: number }>> {
    const params = new HttpParams().set('window', window);
    return this.http
      .get<Array<{ district: string; count: number }>>(
        apiUrl('/dashboard/pending-lab-by-district'),
        { params },
      )
      .pipe(catchError(() => of([])));
  }
}
