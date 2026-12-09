import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { SuccessStoryService } from '../../core/services/success-story.service';
import { MasterDataItem, PublicSuccessStory } from '../../core/models/nirogi.models';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, DatePipe],
  templateUrl: './home.page.html',
  styleUrl: './home.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage implements OnInit {
  private storyService = inject(SuccessStoryService);

  stories = signal<PublicSuccessStory[]>([]);
  districts = signal<MasterDataItem[]>([]);
  publishedCount = signal(0);
  currentPage = signal(0);
  totalPages = signal(0);
  hasNext = signal(false);
  loadingStories = signal(false);
  selectedDistrictId = signal<number | undefined>(undefined);

  pageNumbers = computed(() => {
    const total = this.totalPages();
    const current = this.currentPage();
    const pages: number[] = [];
    const start = Math.max(0, current - 2);
    const end = Math.min(total - 1, current + 2);
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  });

  ngOnInit(): void {
    this.loadStories();
    this.loadDistricts();
    this.loadCount();
  }

  loadStories(): void {
    this.loadingStories.set(true);
    this.storyService.getPublishedStories(this.currentPage(), 6, this.selectedDistrictId()).subscribe({
      next: (res) => {
        this.stories.set(res.content);
        this.totalPages.set(res.totalPages);
        this.hasNext.set(res.hasNext);
        this.loadingStories.set(false);
      },
      error: () => this.loadingStories.set(false),
    });
  }

  loadDistricts(): void {
    this.storyService.getDistricts().subscribe({
      next: (d) => this.districts.set(d),
    });
  }

  loadCount(): void {
    this.storyService.getPublishedCount().subscribe({
      next: (c) => this.publishedCount.set(c),
    });
  }

  onDistrictFilter(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedDistrictId.set(value ? Number(value) : undefined);
    this.currentPage.set(0);
    this.loadStories();
  }

  goToPage(page: number): void {
    this.currentPage.set(page);
    this.loadStories();
    document.getElementById('stories')?.scrollIntoView({ behavior: 'smooth' });
  }
}
