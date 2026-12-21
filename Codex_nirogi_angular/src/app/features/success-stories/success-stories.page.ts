import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { map } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { MasterDataService } from '../../core/services/master-data.service';
import { SuccessStoriesService } from '../../core/services/success-stories.service';
import { StoryStatus, SuccessStory } from '../../core/models/nirogi.models';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { StatusChipComponent } from '../../shared/ui/status-chip.component';
import {
  AGE_UNIT_OPTIONS,
  MAX_TREATMENT_WORDS,
  MIN_TREATMENT_WORDS,
  ageLabel,
  excerpt,
  firstNameOf,
  indianMobile,
  maxWords,
  minWords,
  noPersonalData,
  photoProblem,
  toneFor,
} from './story-format';

@Component({
  selector: 'app-success-stories',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe, PageHeaderComponent, StatusChipComponent],
  templateUrl: './success-stories.page.html',
  styleUrl: './success-stories.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SuccessStoriesPage {
  private readonly api = inject(SuccessStoriesService);
  private readonly auth = inject(AuthService);
  private readonly master = inject(MasterDataService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly ageLabel = ageLabel;
  readonly excerpt = excerpt;
  readonly firstNameOf = firstNameOf;
  readonly toneFor = toneFor;
  readonly ageUnits = AGE_UNIT_OPTIONS;

  readonly isReviewer = computed(() => {
    const role = this.auth.currentUser()?.role;
    return role === 'ADMIN' || role === 'SUPERADMIN';
  });
  readonly isAuthor = computed(() => this.auth.currentUser()?.role === 'NODAL_OFFICER');
  readonly subtitle = computed(() => {
    const user = this.auth.currentUser();
    return user ? `${user.firstName} ${user.lastName} · ${user.districtName ?? ''}`.trim() : '';
  });

  readonly banner = signal<{ ok: boolean; text: string } | null>(null);
  readonly formOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly submitting = signal(false);

  readonly beforeFile = signal<File | null>(null);
  readonly afterFile = signal<File | null>(null);
  readonly beforePreview = signal<string | null>(null);
  readonly afterPreview = signal<string | null>(null);
  readonly beforeProblem = signal<string | null>(null);
  readonly afterProblem = signal<string | null>(null);

  readonly myStories = signal<SuccessStory[]>([]);

  readonly tab = signal<StoryStatus>('PENDING');
  readonly lists = signal<Record<StoryStatus, SuccessStory[] | null>>({
    PENDING: null,
    APPROVED: null,
    REJECTED: null,
  });

  readonly counts = computed(() => {
    const l = this.lists();
    return {
      PENDING: l.PENDING?.length ?? 0,
      APPROVED: l.APPROVED?.length ?? 0,
      REJECTED: l.REJECTED?.length ?? 0,
    };
  });

  readonly rejectId = signal<number | null>(null);
  readonly rejectReason = signal('');

  readonly form = this.fb.group({
    beneficiaryName: ['', [Validators.required, Validators.maxLength(100), noPersonalData]],
    fatherName: ['', [Validators.required, Validators.maxLength(100)]],
    age: [0, [Validators.required, Validators.min(1), Validators.max(150)]],
    ageUnit: ['YEARS' as 'YEARS' | 'MONTHS', Validators.required],
    mobile: ['', [Validators.required, indianMobile]],
    pppNo: ['', [Validators.required, Validators.pattern(/^\d[A-Za-z]{3}\d{4}$/)]],
    districtId: [null as number | null, Validators.required],
    districtName: ['', Validators.required],
    diagnosis: ['', [Validators.required, Validators.maxLength(200)]],
    detectedAt: ['', Validators.required],
    detectedBy: ['', Validators.required],
    treatment: ['', [Validators.required, minWords(MIN_TREATMENT_WORDS), maxWords(MAX_TREATMENT_WORDS), noPersonalData]],
    consentGiven: [false, Validators.requiredTrue],
  });

  readonly districts = signal<{ id: number; name: string }[]>([]);

  constructor() {
    this.reload();
    this.master.getAll().pipe(map((r) => r.districts), takeUntilDestroyed()).subscribe((d) => this.districts.set(d));
  }

  reload(): void {
    if (this.isAuthor()) {
      this.api.mine().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((s) => this.myStories.set(s));
    }
    if (this.isReviewer()) {
      this.loadReviewLists();
    }
  }

  private loadReviewLists(): void {
    for (const status of ['PENDING', 'APPROVED', 'REJECTED'] as StoryStatus[]) {
      this.api
        .listByStatus(status)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((rows) =>
          this.lists.update((prev) => ({ ...prev, [status]: rows })),
        );
    }
  }

  setTab(t: StoryStatus): void {
    this.tab.set(t);
  }

  openNew(): void {
    this.resetForm();
    this.editingId.set(null);
    this.formOpen.set(true);
  }

  startEdit(story: SuccessStory): void {
    this.editingId.set(story.id);
    const dist = this.districts().find((d) => d.name === story.district);
    this.form.patchValue({
      beneficiaryName: story.beneficiaryName,
      fatherName: story.fatherName,
      age: story.age,
      ageUnit: story.ageUnit,
      mobile: story.mobile,
      pppNo: story.pppNo,
      districtId: dist?.id ?? null,
      districtName: story.district ?? '',
      diagnosis: story.diagnosis,
      detectedAt: story.detectedAt,
      detectedBy: story.detectedBy,
      treatment: story.treatment,
      consentGiven: story.consentGiven,
    });
    this.formOpen.set(true);
  }

  onDistrictChange(): void {
    const id = this.form.controls.districtId.value;
    const dist = this.districts().find((d) => d.id === id);
    this.form.controls.districtName.setValue(dist?.name ?? '');
  }

  cancelForm(): void {
    this.formOpen.set(false);
    this.resetForm();
  }

  private resetForm(): void {
    this.form.reset();
    this.clearPhoto('before');
    this.clearPhoto('after');
  }

  onPhoto(which: 'before' | 'after', event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    if (!file) return;
    const problem = photoProblem(file);
    if (which === 'before') {
      this.beforeProblem.set(problem);
      if (problem) return;
      this.beforeFile.set(file);
      this.beforePreview.set(URL.createObjectURL(file));
    } else {
      this.afterProblem.set(problem);
      if (problem) return;
      this.afterFile.set(file);
      this.afterPreview.set(URL.createObjectURL(file));
    }
  }

  clearPhoto(which: 'before' | 'after'): void {
    if (which === 'before') {
      if (this.beforePreview()) URL.revokeObjectURL(this.beforePreview()!);
      this.beforeFile.set(null);
      this.beforePreview.set(null);
      this.beforeProblem.set(null);
    } else {
      if (this.afterPreview()) URL.revokeObjectURL(this.afterPreview()!);
      this.afterFile.set(null);
      this.afterPreview.set(null);
      this.afterProblem.set(null);
    }
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    this.submitting.set(true);
    const draft = this.form.getRawValue();
    const photos = { before: this.beforeFile(), after: this.afterFile() };

    const op$ = this.editingId()
      ? this.api.update(this.editingId()!, draft, photos)
      : this.api.create(draft, photos);

    op$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.submitting.set(false);
        this.formOpen.set(false);
        this.resetForm();
        this.showBanner(true, this.editingId() ? 'Story resubmitted.' : 'Story submitted for review.');
        this.reload();
      },
      error: (err) => {
        this.submitting.set(false);
        this.showBanner(false, err?.error?.message ?? 'Could not submit. Please try again.');
      },
    });
  }

  approve(id: number): void {
    this.api.approve(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (story) => {
        this.moveStory(id, 'PENDING', 'APPROVED', story);
        this.showBanner(true, 'Story approved and published.');
      },
      error: () => this.showBanner(false, 'Could not approve. Please try again.'),
    });
  }

  startReject(id: number): void {
    this.rejectId.set(id);
    this.rejectReason.set('');
  }

  cancelReject(): void {
    this.rejectId.set(null);
  }

  confirmReject(): void {
    const id = this.rejectId();
    const reason = this.rejectReason().trim();
    if (!id || !reason) return;

    this.api.reject(id, reason).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (story) => {
        this.rejectId.set(null);
        this.moveStory(id, 'PENDING', 'REJECTED', story);
        this.showBanner(true, 'Story rejected.');
      },
      error: () => this.showBanner(false, 'Could not reject. Please try again.'),
    });
  }

  private moveStory(id: number, from: StoryStatus, to: StoryStatus, updated: SuccessStory): void {
    this.lists.update((prev) => ({
      ...prev,
      [from]: (prev[from] ?? []).filter((s) => s.id !== id),
      [to]: [updated, ...(prev[to] ?? [])],
    }));
  }

  private showBanner(ok: boolean, text: string): void {
    this.banner.set({ ok, text });
    setTimeout(() => this.banner.set(null), 5000);
  }

  statusTone(status: StoryStatus): 'success' | 'warning' | 'danger' {
    return status === 'APPROVED' ? 'success' : status === 'REJECTED' ? 'danger' : 'warning';
  }
}
