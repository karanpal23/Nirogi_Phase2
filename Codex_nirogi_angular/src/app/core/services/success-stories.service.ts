import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';

import { apiUrl } from '../http/api-url';
import {
  PageResponse,
  PublicSuccessStory,
  StoryStatus,
  SuccessStory,
  SuccessStoryDraft,
  SuccessStoryResponse,
  SuccessStoryListItem,
  StoryAgeUnit,
  MasterDataItem,
} from '../models/nirogi.models';

export interface StoryPhotos {
  before: File | null;
  after: File | null;
}

function mapStatus(backendStatus: string): StoryStatus {
  if (backendStatus === 'PUBLISHED') return 'APPROVED';
  return backendStatus as StoryStatus;
}

function backendStatus(status: StoryStatus): string {
  if (status === 'APPROVED') return 'PUBLISHED';
  return status;
}

function mapPublicStory(s: any): PublicSuccessStory {
  return {
    id: s.id,
    firstName: s.beneficiaryFirstName ?? s.firstName ?? '',
    age: s.age,
    ageUnit: (s.ageUnit ?? 'YEARS').toUpperCase() as StoryAgeUnit,
    district: s.districtName ?? s.district ?? '',
    diagnosis: s.diagnosis,
    detectedAt: s.detectedAt,
    detectedBy: s.detectedBy ?? null,
    treatment: s.treatment,
    beforePhotoUrl: s.beforeImageUrl ?? s.beforePhotoUrl ?? null,
    afterPhotoUrl: s.afterImageUrl ?? s.afterPhotoUrl ?? null,
    publishedAt: s.publishedAt,
  };
}

function mapStory(s: SuccessStoryResponse): SuccessStory {
  return {
    id: s.id,
    beneficiaryName: s.beneficiaryName,
    fatherName: s.fatherName,
    age: s.age,
    ageUnit: (s.ageUnit ?? 'YEARS').toUpperCase() as StoryAgeUnit,
    mobile: s.mobile,
    pppNo: s.pppNo,
    districtId: s.districtId,
    districtName: s.districtName,
    diagnosis: s.diagnosis,
    detectedAt: s.detectedAt,
    detectedBy: s.detectedBy,
    treatment: s.treatment,
    consentGiven: s.consentGiven,
    status: mapStatus(s.status),
    district: s.districtName,
    beforePhotoUrl: s.beforeImageUrl ?? null,
    afterPhotoUrl: s.afterImageUrl ?? null,
    submittedBy: String(s.submittedBy),
    submittedAt: s.submittedAt,
    publishedAt: s.publishedAt,
    reviewedBy: s.reviewedBy != null ? String(s.reviewedBy) : null,
    reviewedAt: s.reviewedAt,
    rejectionReason: s.rejectionReason,
  };
}

function mapListItem(s: SuccessStoryListItem): SuccessStory {
  return {
    id: s.id,
    beneficiaryName: s.beneficiaryName,
    fatherName: '',
    age: s.age,
    ageUnit: (s.ageUnit ?? 'YEARS').toUpperCase() as StoryAgeUnit,
    mobile: '',
    pppNo: '',
    districtId: null,
    districtName: s.districtName,
    diagnosis: s.diagnosis,
    detectedAt: '',
    detectedBy: '',
    treatment: '',
    consentGiven: false,
    status: mapStatus(s.status),
    district: s.districtName,
    beforePhotoUrl: null,
    afterPhotoUrl: s.afterImageUrl ?? null,
    submittedBy: '',
    submittedAt: s.submittedAt,
    publishedAt: s.publishedAt,
    rejectionReason: s.rejectionReason,
  };
}

@Injectable({ providedIn: 'root' })
export class SuccessStoriesService {
  private readonly http = inject(HttpClient);

  getPublished(): Observable<PublicSuccessStory[]> {
    return this.http
      .get<PageResponse<any>>(apiUrl('/public/success-stories'), {
        params: new HttpParams().set('page', 0).set('size', 200),
      })
      .pipe(map((res) => res.content.map(mapPublicStory)));
  }

  mine(): Observable<SuccessStory[]> {
    return this.http
      .get<PageResponse<SuccessStoryListItem>>(apiUrl('/success-stories/my-stories'), {
        params: new HttpParams().set('page', 0).set('size', 200),
      })
      .pipe(map((res) => res.content.map(mapListItem)));
  }

  listByStatus(status: StoryStatus): Observable<SuccessStory[]> {
    const params = new HttpParams()
      .set('status', backendStatus(status))
      .set('page', 0)
      .set('size', 200);
    return this.http
      .get<PageResponse<SuccessStoryListItem>>(apiUrl('/success-stories/by-status'), { params })
      .pipe(map((res) => res.content.map(mapListItem)));
  }

  getById(id: number): Observable<SuccessStory> {
    return this.http.get<SuccessStoryResponse>(apiUrl(`/success-stories/${id}`)).pipe(map(mapStory));
  }

  create(draft: SuccessStoryDraft, photos: StoryPhotos): Observable<SuccessStory> {
    return this.http
      .post<SuccessStoryResponse>(apiUrl('/success-stories'), this.toForm(draft, photos))
      .pipe(map(mapStory));
  }

  update(id: number, draft: SuccessStoryDraft, photos: StoryPhotos): Observable<SuccessStory> {
    return this.http
      .put<SuccessStoryResponse>(apiUrl(`/success-stories/${id}`), this.toForm(draft, photos))
      .pipe(map(mapStory));
  }

  approve(id: number): Observable<SuccessStory> {
    return this.http
      .post<SuccessStoryResponse>(apiUrl('/success-stories/review'), { storyId: id, action: 'APPROVE' })
      .pipe(map(mapStory));
  }

  reject(id: number, reason: string): Observable<SuccessStory> {
    return this.http
      .post<SuccessStoryResponse>(apiUrl('/success-stories/review'), {
        storyId: id,
        action: 'REJECT',
        rejectionReason: reason,
      })
      .pipe(map(mapStory));
  }

  getDistricts(): Observable<MasterDataItem[]> {
    return this.http.get<MasterDataItem[]>(apiUrl('/public/success-stories/districts'));
  }

  private toForm(draft: SuccessStoryDraft, photos: StoryPhotos): FormData {
    const body = new FormData();
    body.append('story', new Blob([JSON.stringify(draft)], { type: 'application/json' }));
    if (photos.before) body.append('beforeImage', photos.before, photos.before.name);
    if (photos.after) body.append('afterImage', photos.after, photos.after.name);
    return body;
  }
}
