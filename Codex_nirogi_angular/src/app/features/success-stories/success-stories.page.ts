import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { SuccessStoryService } from '../../core/services/success-story.service';
import {
  MasterDataItem,
  SuccessStoryListItem,
  SuccessStoryResponse,
  StoryStatus,
} from '../../core/models/nirogi.models';

@Component({
  selector: 'app-success-stories',
  standalone: true,
  imports: [DatePipe, FormsModule],
  templateUrl: './success-stories.page.html',
  styleUrl: './success-stories.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SuccessStoriesPage implements OnInit {
  private auth = inject(AuthService);
  private storyService = inject(SuccessStoryService);

  isAdmin = computed(() => this.auth.currentUser()?.role === 'ADMIN');
  isNodalOfficer = computed(() => this.auth.currentUser()?.role === 'NODAL_OFFICER');

  // Admin state
  adminTab = signal<StoryStatus>('PENDING');
  adminStories = signal<SuccessStoryListItem[]>([]);
  adminPage = signal(0);
  adminTotalPages = signal(0);
  adminHasNext = signal(false);
  pendingCount = signal(0);

  // Nodal Officer state
  myStories = signal<SuccessStoryListItem[]>([]);
  myPage = signal(0);
  myTotalPages = signal(0);
  myHasNext = signal(false);

  // Form state
  showForm = signal(false);
  editingStoryId = signal<number | null>(null);
  submitting = signal(false);
  formDistricts = signal<MasterDataItem[]>([]);
  afterImageFile: File | null = null;
  beforeImageFile: File | null = null;

  formData = {
    beneficiaryName: '',
    fatherName: '',
    age: 0,
    ageUnit: 'years',
    mobile: '',
    pppNo: '',
    districtId: null as number | null,
    districtName: '',
    diagnosis: '',
    detectedAt: '',
    detectedBy: '',
    treatment: '',
    consentGiven: false,
  };

  // Reject modal
  showRejectModal = signal(false);
  rejectStoryId = signal<number | null>(null);
  rejectReason = '';

  // Detail modal
  detailStory = signal<SuccessStoryResponse | null>(null);

  ngOnInit(): void {
    if (this.isAdmin()) {
      this.loadAdminStories();
      this.loadPendingCount();
    }
    if (this.isNodalOfficer()) {
      this.loadMyStories();
    }
    this.loadFormDistricts();
  }

  // ---- Admin Methods ----
  setAdminTab(tab: StoryStatus): void {
    this.adminTab.set(tab);
    this.adminPage.set(0);
    this.loadAdminStories();
  }

  loadAdminStories(): void {
    this.storyService.getStoriesByStatus(this.adminTab(), this.adminPage(), 10).subscribe({
      next: (res) => {
        this.adminStories.set(res.content);
        this.adminTotalPages.set(res.totalPages);
        this.adminHasNext.set(res.hasNext);
      },
    });
  }

  loadPendingCount(): void {
    this.storyService.getCountByStatus('PENDING').subscribe({
      next: (c) => this.pendingCount.set(c),
    });
  }

  setAdminPage(page: number): void {
    this.adminPage.set(page);
    this.loadAdminStories();
  }

  approveStory(storyId: number): void {
    this.storyService.reviewStory({ storyId, action: 'APPROVE' }).subscribe({
      next: () => {
        this.loadAdminStories();
        this.loadPendingCount();
      },
    });
  }

  openRejectModal(storyId: number): void {
    this.rejectStoryId.set(storyId);
    this.rejectReason = '';
    this.showRejectModal.set(true);
  }

  closeRejectModal(): void {
    this.showRejectModal.set(false);
    this.rejectStoryId.set(null);
  }

  confirmReject(): void {
    const id = this.rejectStoryId();
    if (!id || !this.rejectReason.trim()) return;
    this.storyService.reviewStory({ storyId: id, action: 'REJECT', rejectionReason: this.rejectReason.trim() }).subscribe({
      next: () => {
        this.closeRejectModal();
        this.loadAdminStories();
        this.loadPendingCount();
      },
    });
  }

  // ---- Nodal Officer Methods ----
  loadMyStories(): void {
    this.storyService.getMyStories(this.myPage(), 10).subscribe({
      next: (res) => {
        this.myStories.set(res.content);
        this.myTotalPages.set(res.totalPages);
        this.myHasNext.set(res.hasNext);
      },
    });
  }

  setMyPage(page: number): void {
    this.myPage.set(page);
    this.loadMyStories();
  }

  openSubmitForm(): void {
    this.editingStoryId.set(null);
    this.resetFormData();
    this.showForm.set(true);
  }

  editStory(storyId: number): void {
    this.storyService.getStoryById(storyId).subscribe({
      next: (story) => {
        this.editingStoryId.set(storyId);
        this.formData = {
          beneficiaryName: story.beneficiaryName,
          fatherName: story.fatherName,
          age: story.age,
          ageUnit: story.ageUnit || 'years',
          mobile: story.mobile,
          pppNo: story.pppNo,
          districtId: story.districtId,
          districtName: story.districtName,
          diagnosis: story.diagnosis,
          detectedAt: story.detectedAt,
          detectedBy: story.detectedBy,
          treatment: story.treatment,
          consentGiven: story.consentGiven,
        };
        this.showForm.set(true);
      },
    });
  }

  closeForm(): void {
    this.showForm.set(false);
    this.editingStoryId.set(null);
  }

  onAfterImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.afterImageFile = input.files?.[0] || null;
  }

  onBeforeImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.beforeImageFile = input.files?.[0] || null;
  }

  onFormDistrictChange(): void {
    const dist = this.formDistricts().find((d) => d.id === this.formData.districtId);
    if (dist) {
      this.formData.districtName = dist.name;
    }
  }

  submitForm(): void {
    if (!this.formData.consentGiven) {
      alert('Patient consent is required.');
      return;
    }
    if (!this.editingStoryId() && !this.afterImageFile) {
      alert('After treatment image is required.');
      return;
    }

    this.submitting.set(true);
    const fd = new FormData();
    fd.append('story', new Blob([JSON.stringify(this.formData)], { type: 'application/json' }));
    if (this.afterImageFile) {
      fd.append('afterImage', this.afterImageFile);
    }
    if (this.beforeImageFile) {
      fd.append('beforeImage', this.beforeImageFile);
    }

    const request$ = this.editingStoryId()
      ? this.storyService.updateStory(this.editingStoryId()!, fd)
      : this.storyService.submitStory(fd);

    request$.subscribe({
      next: () => {
        this.submitting.set(false);
        this.closeForm();
        this.loadMyStories();
      },
      error: (err) => {
        this.submitting.set(false);
        const msg = err?.error?.message || 'Failed to submit. Please try again.';
        alert(msg);
      },
    });
  }

  // ---- Shared ----
  loadFormDistricts(): void {
    this.storyService.getDistricts().subscribe({
      next: (d) => this.formDistricts.set(d),
    });
  }

  viewDetail(storyId: number): void {
    this.storyService.getStoryById(storyId).subscribe({
      next: (story) => this.detailStory.set(story),
    });
  }

  closeDetail(): void {
    this.detailStory.set(null);
  }

  private resetFormData(): void {
    this.formData = {
      beneficiaryName: '',
      fatherName: '',
      age: 0,
      ageUnit: 'years',
      mobile: '',
      pppNo: '',
      districtId: null,
      districtName: '',
      diagnosis: '',
      detectedAt: '',
      detectedBy: '',
      treatment: '',
      consentGiven: false,
    };
    this.afterImageFile = null;
    this.beforeImageFile = null;
  }
}
