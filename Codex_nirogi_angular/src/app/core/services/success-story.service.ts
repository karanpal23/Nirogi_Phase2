import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { apiUrl } from '../http/api-url';
import {
  PageResponse,
  PublicSuccessStory,
  SuccessStoryResponse,
  SuccessStoryListItem,
  AuditLogEntry,
  ReviewAction,
  MasterDataItem,
} from '../models/nirogi.models';

@Injectable({ providedIn: 'root' })
export class SuccessStoryService {
  private http = inject(HttpClient);

  getPublishedStories(page = 0, size = 10, districtId?: number): Observable<PageResponse<PublicSuccessStory>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (districtId) {
      params = params.set('districtId', districtId);
    }
    return this.http.get<PageResponse<PublicSuccessStory>>(apiUrl('/public/success-stories'), { params });
  }

  getPublishedCount(): Observable<number> {
    return this.http.get<number>(apiUrl('/public/success-stories/count'));
  }

  getDistricts(): Observable<MasterDataItem[]> {
    return this.http.get<MasterDataItem[]>(apiUrl('/public/success-stories/districts'));
  }

  submitStory(formData: FormData): Observable<SuccessStoryResponse> {
    return this.http.post<SuccessStoryResponse>(apiUrl('/success-stories'), formData);
  }

  updateStory(id: number, formData: FormData): Observable<SuccessStoryResponse> {
    return this.http.put<SuccessStoryResponse>(apiUrl(`/success-stories/${id}`), formData);
  }

  reviewStory(review: ReviewAction): Observable<SuccessStoryResponse> {
    return this.http.post<SuccessStoryResponse>(apiUrl('/success-stories/review'), review);
  }

  getStoriesByStatus(status: string, page = 0, size = 10): Observable<PageResponse<SuccessStoryListItem>> {
    const params = new HttpParams().set('status', status).set('page', page).set('size', size);
    return this.http.get<PageResponse<SuccessStoryListItem>>(apiUrl('/success-stories/by-status'), { params });
  }

  getMyStories(page = 0, size = 10): Observable<PageResponse<SuccessStoryListItem>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<SuccessStoryListItem>>(apiUrl('/success-stories/my-stories'), { params });
  }

  getStoryById(id: number): Observable<SuccessStoryResponse> {
    return this.http.get<SuccessStoryResponse>(apiUrl(`/success-stories/${id}`));
  }

  getAuditLog(id: number): Observable<AuditLogEntry[]> {
    return this.http.get<AuditLogEntry[]>(apiUrl(`/success-stories/${id}/audit-log`));
  }

  getCountByStatus(status: string): Observable<number> {
    const params = new HttpParams().set('status', status);
    return this.http.get<number>(apiUrl('/success-stories/count'), { params });
  }
}
