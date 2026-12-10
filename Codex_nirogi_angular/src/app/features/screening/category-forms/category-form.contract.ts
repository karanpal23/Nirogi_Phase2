import { OutputEmitterRef } from '@angular/core';

import { CategoryFormPayload } from '../../../core/models/nirogi.models';

export interface CategoryFormComponent {
  payloadChange: OutputEmitterRef<CategoryFormPayload>;
  labTestsChange: OutputEmitterRef<string[]>;
  sectionOpened: OutputEmitterRef<void>;
  snapshot(): CategoryFormPayload;
  patchPayload(payload: CategoryFormPayload): void;
  openAllSections(): void;
  closeAllSections(): void;
  /** False when a conditionally-required field (e.g. Reason for refer) is empty. */
  isValid(): boolean;
  /** Marks every control touched so validation errors become visible. */
  markTouched(): void;
}
