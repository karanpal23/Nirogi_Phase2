import { Injectable, signal } from '@angular/core';

/**
 * Singleton that survives component destruction so the beneficiary search
 * PPP-ID is still populated when the user navigates back from the
 * screening page. Cleared only when the user explicitly types a new
 * value or presses Clear.
 */
@Injectable({ providedIn: 'root' })
export class BeneficiarySearchStateService {
  readonly pppId = signal<string>('');
  /** Stores the district NAME (e.g. "Ambala") because the beneficiary table
   *  has a string district column, not a numeric FK. */
  readonly districtName = signal<string | null>(null);

  /**
   * Member IDs screened in the current browser session.
   * Used to immediately flip the "Next" → "View" button after a successful
   * screening, without waiting for the next backend search round-trip.
   */
  readonly justScreenedMemberIds = signal<string[]>([]);

  save(pppId: string, districtName: string | null): void {
    this.pppId.set(pppId);
    this.districtName.set(districtName);
  }

  markAsScreened(memberId: string): void {
    this.justScreenedMemberIds.update((ids) =>
      ids.includes(memberId) ? ids : [...ids, memberId],
    );
  }

  clear(): void {
    this.pppId.set('');
    this.districtName.set(null);
  }
}
