import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, catchError, finalize, of, startWith } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import {
  MasterDataItem,
  StoryAgeUnit,
  StoryStatus,
  SuccessStory,
  SuccessStoryDraft,
} from '../../core/models/nirogi.models';
import { MasterDataService } from '../../core/services/master-data.service';
import { SuccessStoriesService } from '../../core/services/success-stories.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { StatusChipComponent } from '../../shared/ui/status-chip.component';
import {
  AGE_UNIT_OPTIONS,
  MAX_TREATMENT_WORDS,
  MIN_TREATMENT_WORDS,
  ageLabel,
  containsPersonalData,
  firstNameOf,
  indianMobile,
  maxWords,
  minWords,
  noPersonalData,
  photoProblem,
  wordCount,
} from './story-format';

type PhotoKind = 'before' | 'after';
type FormName = keyof SuccessStoryDraft;

interface Banner {
  tone: 'ok' | 'error';
  text: string;
}

const EMPTY_LISTS: Record<StoryStatus, SuccessStory[] | null> = { PENDING: null, APPROVED: null, REJECTED: null };

/**
 * Nodal officers write success stories for their district; the superadmin approves them
 * before they appear on the public home page. One page, two views, chosen by role.
 */
@Component({
  selector: 'app-success-stories-page',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe, PageHeaderComponent, StatusChipComponent],
  templateUrl: './success-stories.page.html',
  styleUrl: './success-stories.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SuccessStoriesPage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly api = inject(SuccessStoriesService);
  private readonly masterData = inject(MasterDataService);
  private readonly destroyRef = inject(DestroyRef);

  readonly formPanel = viewChild<ElementRef<HTMLElement>>('formPanel');

  readonly maxWords = MAX_TREATMENT_WORDS;
  readonly ageUnits = AGE_UNIT_OPTIONS;
  readonly ageLabel = ageLabel;

  readonly role = computed(() => this.auth.currentUser()?.role);
  readonly isReviewer = computed(() => this.role() === 'SUPERADMIN');
  readonly isAuthor = computed(() => this.role() === 'NODAL_OFFICER');
  readonly districtName = computed(() => this.auth.currentUser()?.districtName ?? '');

  readonly subtitle = computed(() =>
    this.isReviewer()
      ? 'Review stories sent by district nodal officers. Approved stories appear on the public home page.'
      : 'Share a patient\u2019s recovery. Your story is shown on the public home page after the State Superadmin approves it.',
  );

  readonly banner = signal<Banner | null>(null);
  readonly loading = signal(false);
  readonly loadFailed = signal(false);

  /* ───────────── Nodal officer: form ───────────── */

  readonly formOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);

  readonly form = this.fb.group({
    beneficiaryName: ['', [Validators.required, Validators.maxLength(80)]],
    fatherName: ['', [Validators.required, Validators.maxLength(80)]],
    age: this.fb.control<number | null>(null, [Validators.required, Validators.min(0), Validators.max(120)]),
    ageUnit: this.fb.control<StoryAgeUnit>('YEARS'),
    mobile: ['', [Validators.required, indianMobile]],
    pppNo: ['', [Validators.required, Validators.pattern(/^\d[A-Za-z]{3}\d{4}$/)]],
    districtId: this.fb.control<number | null>(this.auth.currentUser()?.districtId ?? null, Validators.required),
    districtName: [this.auth.currentUser()?.districtName ?? '', Validators.required],
    diagnosis: ['', [Validators.required, Validators.maxLength(150), noPersonalData]],
    detectedAt: ['', [Validators.required, Validators.maxLength(120), noPersonalData]],
    detectedBy: ['', [Validators.required, Validators.maxLength(120), noPersonalData]],
    treatment: [
      '',
      [Validators.required, minWords(MIN_TREATMENT_WORDS), maxWords(MAX_TREATMENT_WORDS), noPersonalData],
    ],
    consentGiven: [false, Validators.requiredTrue],
  });

  private readonly treatmentText = toSignal(
    this.form.controls.treatment.valueChanges.pipe(startWith(this.form.controls.treatment.value)),
    { initialValue: '' },
  );
  readonly treatmentWords = computed(() => wordCount(this.treatmentText()));

  /** All districts, for the District drop-down. Nodal officers start on their own district. */
  readonly districts = signal<MasterDataItem[]>([]);

  /** Facility names in the officer's own district, offered as suggestions. */
  readonly facilities = toSignal(this.districtFacilities(), { initialValue: [] as MasterDataItem[] });

  /* Pictures */
  readonly beforeFile = signal<File | null>(null);
  readonly afterFile = signal<File | null>(null);
  readonly beforePreview = signal<string | null>(null);
  readonly afterPreview = signal<string | null>(null);
  /** Pictures already stored on a rejected story that is being edited. */
  readonly existingBefore = signal<string | null>(null);
  readonly existingAfter = signal<string | null>(null);
  readonly photoErrors = signal<Record<PhotoKind, string>>({ before: '', after: '' });
  readonly afterMissing = signal(false);

  /* ───────────── Lists ───────────── */

  readonly myStories = signal<SuccessStory[]>([]);

  readonly tab = signal<StoryStatus>('PENDING');
  readonly lists = signal<Record<StoryStatus, SuccessStory[] | null>>(EMPTY_LISTS);
  readonly counts = computed(() => ({
    PENDING: this.lists().PENDING?.length ?? 0,
    APPROVED: this.lists().APPROVED?.length ?? 0,
    REJECTED: this.lists().REJECTED?.length ?? 0,
  }));
  readonly visibleStories = computed(() => this.lists()[this.tab()] ?? []);
  readonly tabs: ReadonlyArray<{ key: StoryStatus; label: string }> = [
    { key: 'PENDING', label: 'Waiting for review' },
    { key: 'APPROVED', label: 'Published' },
    { key: 'REJECTED', label: 'Rejected' },
  ];

  readonly busyId = signal<number | null>(null);
  readonly rejectingId = signal<number | null>(null);
  readonly rejectReason = signal('');

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.revoke(this.beforePreview());
      this.revoke(this.afterPreview());
    });
    // Drop the "fix the highlighted fields" message as soon as the form is valid again.
    this.form.statusChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.banner()?.tone === 'error' && this.form.valid) this.banner.set(null);
    });
    this.masterData
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (r) => this.districts.set(r.districts), error: () => this.districts.set([]) });
    this.reload();
  }

  onDistrictChange(): void {
    const id = this.form.controls.districtId.value;
    const dist = this.districts().find((d) => d.id === id);
    this.form.controls.districtName.setValue(dist?.name ?? '');
  }

  private districtFacilities(): Observable<MasterDataItem[]> {
    const districtId = this.auth.currentUser()?.districtId;
    if (!districtId) return of([]);
    return this.masterData.facilitiesByDistrict(districtId).pipe(catchError(() => of([] as MasterDataItem[])));
  }

  /* ───────────── Loading ───────────── */

  reload(): void {
    this.loadFailed.set(false);
    if (this.isReviewer()) {
      this.loadReviewLists();
    } else if (this.isAuthor()) {
      this.loading.set(true);
      this.api
        .mine()
        .pipe(
          finalize(() => this.loading.set(false)),
          takeUntilDestroyed(this.destroyRef),
        )
        .subscribe({
          next: (rows) => this.myStories.set(rows),
          error: () => this.loadFailed.set(true),
        });
    }
  }

  private loadReviewLists(): void {
    this.loading.set(true);
    let pending = 3;
    const done = () => {
      pending -= 1;
      if (pending === 0) this.loading.set(false);
    };
    for (const status of ['PENDING', 'APPROVED', 'REJECTED'] as const) {
      this.api
        .listByStatus(status)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (rows) => {
            this.lists.update((l) => ({ ...l, [status]: rows }));
            done();
          },
          error: () => {
            this.loadFailed.set(true);
            done();
          },
        });
    }
  }

  /* ───────────── Nodal officer: form actions ───────────── */

  openNew(): void {
    this.resetForm();
    this.formOpen.set(true);
    this.scrollToForm();
  }

  startEdit(story: SuccessStory): void {
    this.resetForm();
    this.editingId.set(story.id);
    this.form.patchValue({
      beneficiaryName: story.beneficiaryName,
      fatherName: story.fatherName,
      age: story.age,
      ageUnit: story.ageUnit,
      mobile: story.mobile,
      pppNo: story.pppNo,
      districtId: this.districts().find((d) => d.name === story.district)?.id ?? story.districtId ?? null,
      districtName: story.district ?? '',
      diagnosis: story.diagnosis,
      detectedAt: story.detectedAt,
      detectedBy: story.detectedBy,
      treatment: story.treatment,
      consentGiven: story.consentGiven,
    });
    this.existingBefore.set(story.beforePhotoUrl ?? null);
    this.existingAfter.set(story.afterPhotoUrl ?? null);
    this.formOpen.set(true);
    this.scrollToForm();
  }

  cancelForm(): void {
    this.resetForm();
    this.formOpen.set(false);
  }

  private resetForm(): void {
    this.form.reset({
      ageUnit: 'YEARS',
      consentGiven: false,
      districtId: this.auth.currentUser()?.districtId ?? null,
      districtName: this.auth.currentUser()?.districtName ?? '',
    });
    this.editingId.set(null);
    this.clearPhoto('before');
    this.clearPhoto('after');
    this.existingBefore.set(null);
    this.existingAfter.set(null);
    this.photoErrors.set({ before: '', after: '' });
    this.afterMissing.set(false);
  }

  private scrollToForm(): void {
    setTimeout(() => this.formPanel()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  }

  onPhoto(kind: PhotoKind, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (!file) return;

    const problem = photoProblem(file);
    this.photoErrors.update((e) => ({ ...e, [kind]: problem ?? '' }));
    if (problem) return;

    this.setPhoto(kind, file);
    if (kind === 'after') this.afterMissing.set(false);
  }

  clearPhoto(kind: PhotoKind): void {
    this.setPhoto(kind, null);
    this.photoErrors.update((e) => ({ ...e, [kind]: '' }));
  }

  /** Removes the picture already stored on a story that is being edited. */
  dropExisting(kind: PhotoKind): void {
    (kind === 'before' ? this.existingBefore : this.existingAfter).set(null);
  }

  private setPhoto(kind: PhotoKind, file: File | null): void {
    const fileSignal = kind === 'before' ? this.beforeFile : this.afterFile;
    const previewSignal = kind === 'before' ? this.beforePreview : this.afterPreview;
    this.revoke(previewSignal());
    fileSignal.set(file);
    previewSignal.set(file ? URL.createObjectURL(file) : null);
  }

  private revoke(url: string | null): void {
    if (url) URL.revokeObjectURL(url);
  }

  submit(): void {
    const needsAfter = !this.afterFile() && !this.existingAfter();
    this.afterMissing.set(needsAfter);
    if (this.form.invalid || needsAfter) {
      this.form.markAllAsTouched();
      this.banner.set({ tone: 'error', text: 'Please fix the highlighted fields before submitting.' });
      return;
    }

    const raw = this.form.getRawValue();
    const draft: SuccessStoryDraft = {
      beneficiaryName: raw.beneficiaryName.trim(),
      fatherName: raw.fatherName.trim(),
      age: Number(raw.age),
      ageUnit: raw.ageUnit,
      mobile: raw.mobile.replace(/[\s-]/g, ''),
      pppNo: raw.pppNo.trim().toUpperCase(),
      districtId: raw.districtId,
      districtName: raw.districtName,
      diagnosis: raw.diagnosis.trim(),
      detectedAt: raw.detectedAt.trim(),
      detectedBy: raw.detectedBy.trim(),
      treatment: raw.treatment.trim(),
      consentGiven: raw.consentGiven,
    };
    const photos = { before: this.beforeFile(), after: this.afterFile() };
    const editingId = this.editingId();
    const request$ = editingId === null ? this.api.create(draft, photos) : this.api.update(editingId, draft, photos);

    this.saving.set(true);
    this.banner.set(null);
    request$
      .pipe(
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.banner.set({
            tone: 'ok',
            text: 'Submitted. The State Superadmin will review it before it appears on the home page.',
          });
          this.cancelForm();
          this.reload();
        },
        error: (err) =>
          this.banner.set({ tone: 'error', text: err.error?.message ?? 'Could not submit the story. Please try again.' }),
      });
  }

  /** Whether to show the error under a field. */
  showError(name: FormName): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  errorText(name: FormName): string {
    const errors = this.form.controls[name].errors;
    if (!errors) return '';
    if (errors['required'] || errors['requiredTrue']) return 'This is required.';
    if (errors['personalData']) return 'Remove phone numbers, ID numbers or e-mail addresses from this text.';
    if (errors['mobile']) return 'Enter a 10-digit mobile number.';
    if (errors['pattern']) return 'PPP No looks like 1ABC2345: one digit, three letters, four digits.';
    if (errors['maxWords']) return `Keep it within ${MAX_TREATMENT_WORDS} words.`;
    if (errors['minWords']) return `Write at least ${MIN_TREATMENT_WORDS} words.`;
    if (errors['maxlength']) return 'This is too long.';
    if (errors['min'] || errors['max']) return 'Enter a valid age.';
    return 'Please check this field.';
  }

  /* ───────────── Superadmin: review actions ───────────── */

  setTab(tab: StoryStatus): void {
    this.tab.set(tab);
    this.rejectingId.set(null);
  }

  approve(story: SuccessStory): void {
    this.busyId.set(story.id);
    this.banner.set(null);
    this.api
      .approve(story.id)
      .pipe(
        finalize(() => this.busyId.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (updated) => {
          this.moveStory(story, 'APPROVED', updated);
          this.banner.set({ tone: 'ok', text: 'Published. It now appears on the public home page.' });
        },
        error: (err) =>
          this.banner.set({ tone: 'error', text: err.error?.message ?? 'Could not publish the story.' }),
      });
  }

  startReject(story: SuccessStory): void {
    this.rejectingId.set(story.id);
    this.rejectReason.set('');
  }

  cancelReject(): void {
    this.rejectingId.set(null);
  }

  onReason(event: Event): void {
    this.rejectReason.set((event.target as HTMLTextAreaElement).value);
  }

  confirmReject(story: SuccessStory): void {
    const reason = this.rejectReason().trim();
    if (reason.length < 5) return;
    this.busyId.set(story.id);
    this.banner.set(null);
    this.api
      .reject(story.id, reason)
      .pipe(
        finalize(() => this.busyId.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (updated) => {
          this.rejectingId.set(null);
          this.moveStory(story, 'REJECTED', updated);
          this.banner.set({
            tone: 'ok',
            text: story.status === 'APPROVED' ? 'Removed from the home page.' : 'Sent back to the nodal officer with your reason.',
          });
        },
        error: (err) =>
          this.banner.set({ tone: 'error', text: err.error?.message ?? 'Could not update the story.' }),
      });
  }

  /** Moves a story between the status lists without reloading everything. */
  private moveStory(story: SuccessStory, to: StoryStatus, updated: SuccessStory | null): void {
    const next: SuccessStory = { ...story, ...(updated ?? {}), status: to };
    this.lists.update((lists) => ({
      ...lists,
      [story.status]: (lists[story.status] ?? []).filter((s) => s.id !== story.id),
      [to]: [next, ...(lists[to] ?? [])],
    }));
  }

  /* ───────────── Template helpers ───────────── */

  tone(status: StoryStatus): 'success' | 'warning' | 'danger' {
    return status === 'APPROVED' ? 'success' : status === 'REJECTED' ? 'danger' : 'warning';
  }

  statusLabel(status: StoryStatus): string {
    return status === 'APPROVED' ? 'Published' : status === 'REJECTED' ? 'Rejected' : 'Waiting for review';
  }

  publicName(story: SuccessStory): string {
    return firstNameOf(story.beneficiaryName);
  }

  /** True when free text looks like it contains a phone number, ID or e-mail address. */
  hasPersonalData(story: SuccessStory): boolean {
    return [story.diagnosis, story.detectedAt, story.detectedBy, story.treatment].some((t) => containsPersonalData(t));
  }
}
