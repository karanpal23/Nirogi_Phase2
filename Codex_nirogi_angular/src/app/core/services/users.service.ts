import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { apiUrl } from '../http/api-url';
import { CreateUserRequest, PageResponse, UserListQuery, UserResponse } from '../models/nirogi.models';

@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly http = inject(HttpClient);

  getAll(query: UserListQuery): Observable<PageResponse<UserResponse>> {
    let params = new HttpParams().set('page', query.page).set('size', query.size);
    if (query.districtId != null) params = params.set('districtId', query.districtId);
    if (query.role != null) params = params.set('role', query.role);
    if (query.isActive != null) params = params.set('isActive', query.isActive);
    return this.http.get<PageResponse<UserResponse>>(apiUrl('/users'), { params });
  }

  create(request: CreateUserRequest): Observable<UserResponse> {
    return this.http.post<UserResponse>(apiUrl('/users'), request);
  }

  disable(userId: number): Observable<void> {
    return this.http.patch<void>(apiUrl(`/users/${userId}/disable`), {});
  }

  enable(userId: number): Observable<void> {
    return this.http.patch<void>(apiUrl(`/users/${userId}/enable`), {});
  }
}
