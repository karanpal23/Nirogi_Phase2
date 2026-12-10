import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { apiUrl } from '../http/api-url';
import {
  CreateLabOrderRequest,
  LabOrderResponse,
  LabQueueItem,
  LabResultItem,
  LabTestRecord,
  SubmitLabResultsRequest,
} from '../models/nirogi.models';
import { LAB_TEST_FIELD_MAP } from '../../features/screening/category-forms/category-form-fields';

const REVERSE_FIELD_MAP: Record<string, string> = {};
for (const [parent, subs] of Object.entries(LAB_TEST_FIELD_MAP)) {
  if (subs.length > 1) {
    for (const sub of subs) {
      REVERSE_FIELD_MAP[sub] = parent;
    }
  }
}

export interface LabFetchResult {
  tests: LabTestRecord[];
  orderStatus: string | null;
}

type LabTestsApiResponse =
  | Array<string | Partial<LabTestRecord>>
  | {
      referenceId?: string;
      status?: string;
      tests?: Array<string | Partial<LabTestRecord>>;
      labTests?: Array<string | Partial<LabTestRecord>>;
      results?: Array<string | Partial<LabTestRecord>>;
    };

@Injectable({ providedIn: 'root' })
export class LabWorkflowService {
  private readonly http = inject(HttpClient);

  createOrder(request: CreateLabOrderRequest): Observable<LabOrderResponse> {
    return this.http.post<LabOrderResponse>(apiUrl('/lab/order'), request);
  }

  submitResults(request: SubmitLabResultsRequest): Observable<LabOrderResponse> {
    const collapsed = this.collapseExpandedResults(request.results);
    return this.http.post<LabOrderResponse>(apiUrl('/lab/results'), {
      ...request,
      results: collapsed,
    });
  }

  pendingQueue(): Observable<LabQueueItem[]> {
    return this.http.get<LabQueueItem[]>(apiUrl('/lab/pending'));
  }

  testsByReference(referenceId: string): Observable<LabFetchResult> {
    const encodedReference = encodeURIComponent(referenceId);
    return this.http
      .get<LabTestsApiResponse>(apiUrl(`/lab/tests/${encodedReference}`))
      .pipe(map((response) => this.normalizeLabResponse(response)));
  }

  private parseCompositeValue(value?: string): Record<string, string> {
    const map: Record<string, string> = {};
    if (!value) return map;
    for (const part of value.split(',')) {
      const idx = part.indexOf(':');
      if (idx > 0) {
        const key = part.substring(0, idx).trim();
        const val = part.substring(idx + 1).trim();
        map[key] = val;
      }
    }
    return map;
  }

  private collapseExpandedResults(results: LabResultItem[]): LabResultItem[] {
    const grouped = new Map<string, LabResultItem[]>();
    const direct: LabResultItem[] = [];

    for (const r of results) {
      const parent = REVERSE_FIELD_MAP[r.testCode];
      if (parent) {
        const list = grouped.get(parent) ?? [];
        list.push(r);
        grouped.set(parent, list);
      } else {
        direct.push(r);
      }
    }

    for (const [parent, subs] of grouped) {
      const combined = subs
        .map((s) => {
          const shortName = s.testCode.replace(/^[^–]+–\s*/, '');
          return `${shortName}: ${s.resultValue}`;
        })
        .join(', ');
      direct.push({
        testCode: parent,
        resultValue: combined,
        remarks: subs.map((s) => s.remarks).filter(Boolean).join('; ') || undefined,
        normalRange: subs[0]?.normalRange,
      });
    }

    return direct;
  }

  private normalizeLabResponse(response: LabTestsApiResponse): LabFetchResult {
    const orderStatus = Array.isArray(response) ? null : (response.status ?? null);
    const source = Array.isArray(response)
      ? response
      : (response.tests ?? response.labTests ?? response.results ?? []);

    const tests = source
      .flatMap((item) => {
        const record: LabTestRecord =
          typeof item === 'string'
            ? ({ testCode: item } as LabTestRecord)
            : ({
                testCode: item.testCode ?? '',
                testName: item.testName,
                normalRange: item.normalRange,
                status: item.status,
                resultValue: item.resultValue,
                remarks: item.remarks,
              } as LabTestRecord);

        const subFields = LAB_TEST_FIELD_MAP[record.testCode];
        if (subFields && subFields.length > 1) {
          const parsed = this.parseCompositeValue(record.resultValue);
          return subFields.map((f) => {
            const shortName = f.replace(/^[^–]+–\s*/, '');
            const val = parsed[shortName];
            return { ...record, testCode: f, resultValue: val ?? record.resultValue } as LabTestRecord;
          });
        }
        return [record];
      })
      .filter((item) => item.testCode.trim().length > 0);

    return { tests, orderStatus };
  }
}
