import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  OnInit,
  signal,
  ViewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { catchError, finalize, of, startWith, switchMap } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { USER_ROLES, UserResponse, UserRole } from '../../core/models/nirogi.models';
import { MasterDataService } from '../../core/services/master-data.service';
import { UsersService } from '../../core/services/users.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { StatusChipComponent } from '../../shared/ui/status-chip.component';

/** Strips everything but digits, then drops a leading "91" country code if that
 *  leaves exactly 10 digits - so "+91 98765-43210", "91 9876543210" and a bare
 *  "9876543210" all normalize to the same 10-digit value the backend requires. */
function normalizeMobile(raw: string): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  return digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
}

function tenDigitMobileValidator(control: AbstractControl): ValidationErrors | null {
  return /^[0-9]{10}$/.test(normalizeMobile(control.value)) ? null : { mobileFormat: true };
}

@Component({
  selector: 'app-users-page',
  standalone: true,
  imports: [ReactiveFormsModule, PageHeaderComponent, StatusChipComponent],
  templateUrl: './users.page.html',
  styleUrl: './users.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersPage implements OnInit {
  @ViewChild('addDialog') addDialog!: ElementRef<HTMLDialogElement>;

  private readonly fb = inject(NonNullableFormBuilder);
  private readonly masterDataService = inject(MasterDataService);
  private readonly usersService = inject(UsersService);
  readonly auth = inject(AuthService);

  readonly roles = USER_ROLES;
  readonly saving = signal(false);
  readonly actionLoading = signal<number | null>(null);
  readonly formMessage = signal('');
  readonly listMessage = signal('');
  readonly listLoading = signal(false);

  readonly users = signal<UserResponse[]>([]);
  readonly totalElements = signal(0);
  readonly page = signal(0);
  readonly pageSize = 15;

  readonly isSuperAdmin = computed(() => this.auth.currentUser()?.role === 'SUPERADMIN');

  readonly filterForm = this.fb.group({
    role: this.fb.control<UserRole | null>(null),
    isActive: this.fb.control<boolean | null>(null),
    districtId: this.fb.control<number | null>(null),
  });

  readonly addForm = this.fb.group({
    role: ['DOCTOR' as UserRole, Validators.required],
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    // Accepts spaces/dashes/+91 - normalized to a bare 10-digit value before submit (see normalizeMobile).
    mobile: ['', [Validators.required, tenDigitMobileValidator]],
    email: ['', [Validators.required, Validators.email]],
    designationId: this.fb.control<number | null>(null),
    districtId: this.fb.control<number | null>(null),
    facilityId: this.fb.control<number | null>(null),
    facilityTypeId: this.fb.control<number | null>(null),
  });

  readonly masterData = toSignal(this.masterDataService.getAll().pipe(catchError(() => of(null))), {
    initialValue: null,
  });

  readonly addFacilities = toSignal(
    this.addForm.controls.districtId.valueChanges.pipe(
      startWith(this.addForm.controls.districtId.value),
      switchMap((id) => (id ? this.masterDataService.facilitiesByDistrict(id) : of([]))),
      catchError(() => of([])),
    ),
    { initialValue: [] },
  );

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.listLoading.set(true);
    this.listMessage.set('');
    const f = this.filterForm.getRawValue();
    this.usersService
      .getAll({ page: this.page(), size: this.pageSize, ...f })
      .pipe(finalize(() => this.listLoading.set(false)))
      .subscribe({
        next: (res) => {
          this.users.set(res.content);
          this.totalElements.set(res.totalElements);
        },
        error: () => this.listMessage.set('Unable to load users.'),
      });
  }

  applyFilter(): void {
    this.page.set(0);
    this.loadUsers();
  }

  goToPage(p: number): void {
    this.page.set(p);
    this.loadUsers();
  }

  get totalPages(): number {
    return Math.ceil(this.totalElements() / this.pageSize);
  }

  openAddDialog(): void {
    this.addForm.reset({ role: 'DOCTOR' });
    this.formMessage.set('');
    // Defensive: if a prior attempt's request never resolved (network drop, hung
    // connection), `saving` could still be stuck true from before, which would
    // leave the Create button permanently disabled with no way to retry.
    this.saving.set(false);
    this.addDialog.nativeElement.showModal();
  }

  closeAddDialog(): void {
    this.addDialog.nativeElement.close();
  }

  /** A disabled <button> fires no DOM event at all, so without this the form can
   *  look "broken" - filled in but the button silently does nothing. */
  get invalidFieldLabels(): string[] {
    const c = this.addForm.controls;
    const labels: Array<[boolean, string]> = [
      [c.role.invalid, 'Role'],
      [c.firstName.invalid, 'First name'],
      [c.lastName.invalid, 'Last name'],
      [c.mobile.invalid, 'Mobile'],
      [c.email.invalid, 'Email'],
    ];
    return labels.filter(([invalid]) => invalid).map(([, label]) => label);
  }

  create(): void {
    console.log('create() called');
    if (this.addForm.invalid) {
      this.addForm.markAllAsTouched();
      this.formMessage.set(`Please fix: ${this.invalidFieldLabels.join(', ')}.`);
      return;
    }

    this.saving.set(true);
    this.formMessage.set('');

    const raw = this.addForm.getRawValue();
    this.usersService
      .create({ ...raw, mobile: normalizeMobile(raw.mobile) })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (user) => {
          this.closeAddDialog();
          this.formMessage.set('');
          this.users.update((list) => [user, ...list]);
          this.totalElements.update((n) => n + 1);
        },
        error: (error) => this.formMessage.set(this.extractErrorMessage(error)),
      });
  }

  /**
   * @Valid failures come back as {message: "Validation failed", fieldErrors: [{field, message}]} -
   * the generic top-level message alone doesn't say what was wrong (e.g. mobile format),
   * so prefer the specific field messages when present.
   */
  private extractErrorMessage(error: { error?: { message?: string; fieldErrors?: Array<{ field: string; message: string }> } }): string {
    const fieldErrors = error.error?.fieldErrors;
    if (fieldErrors?.length) {
      return fieldErrors.map((f) => f.message).join(' ');
    }
    return error.error?.message ?? 'Unable to create user.';
  }

  toggleActive(user: UserResponse): void {
    this.actionLoading.set(user.id);
    const action$ = user.isActive ? this.usersService.disable(user.id) : this.usersService.enable(user.id);
    action$.pipe(finalize(() => this.actionLoading.set(null))).subscribe({
      next: () => {
        this.users.update((list) =>
          list.map((u) => (u.id === user.id ? { ...u, isActive: !u.isActive } : u)),
        );
      },
      error: (err) => this.listMessage.set(err.error?.message ?? 'Action failed.'),
    });
  }

  fullName(user: UserResponse): string {
    return `${user.firstName} ${user.lastName}`.trim();
  }
}
