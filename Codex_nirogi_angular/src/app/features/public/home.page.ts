import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  NgZone,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { PublicSuccessStory } from '../../core/models/nirogi.models';
import { SuccessStoriesService } from '../../core/services/success-stories.service';
import { CountUpDirective } from '../../shared/ui/count-up.directive';
import { RevealDirective } from '../../shared/ui/reveal.directive';
import { ageLabel, excerpt, toneFor } from '../success-stories/story-format';

/** Page sections reachable from the menu, in page order. */
const NAV: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'stories', label: 'Success stories' },
  { id: 'how', label: 'How it works' },
  { id: 'about', label: 'About' },
];

interface Leader {
  id: string;
  /** Designation, shown above the name. */
  role: string;
  name: string;
  tone: 'orange' | 'blue' | 'teal' | 'green' | 'navy';
  /** Add a picture later by setting this, for example '/img/leaders/cm.jpg'. Without it an icon is shown. */
  photoUrl?: string;
}

/* Office holders, in order of seniority, shown in one row. These are public details as of November 2026: the
   Chief Minister, Health Minister, ACS Health and DG Health come from news reports and government orders. Postings change, so check this list before going live. */
const LEADERS: ReadonlyArray<Leader> = [
  { id: 'cm', role: 'Chief Minister', name: 'Shri Nayab Singh Saini', tone: 'orange' },
  { id: 'hm', role: 'Health Minister', name: 'Smt. Arti Singh Rao', tone: 'blue' },
  { id: 'acs', role: 'Additional Chief Secretary, Health', name: 'Dr. Sumita Misra, IAS', tone: 'teal' },
  { id: 'dg', role: 'Director General, Health Services', name: 'Dr. Manish Bansal', tone: 'green' },
];

/* Current rules: income limit ₹3 lakh, everyone aged 70 and above at any income, and repeat check-ups
   from 23 February 2026. The facility count comes from the SOP of Nov 2022, which has not been updated:
   check it against the latest data before the page goes live. */
const STATS: ReadonlyArray<{
  value: number;
  prefix?: string;
  suffix?: string;
  label: string;
  note: string;
  tone: 'blue' | 'teal' | 'green' | 'orange';
}> = [
  { value: 3, prefix: '₹', suffix: ' lakh', label: 'Family income limit', note: 'Raised from ₹1.8 lakh per year', tone: 'blue' },
  { value: 2, suffix: ' years', label: 'Repeat check-up', note: 'After your last check-up', tone: 'orange' },
  { value: 2191, label: 'Health facilities', note: 'Hospitals, CHCs, PHCs and wellness centres', tone: 'teal' },
  { value: 70, suffix: '+ years', label: 'Irrespective of family income', note: 'Everyone aged 70 and above', tone: 'green' },
];

const STEPS: ReadonlyArray<{ title: string; text: string }> = [
  {
    title: 'Your health worker visits',
    text: 'An ASHA, ANM or Anganwadi worker tells your family the date and place of the check-up.',
  },
  {
    title: 'Register at the facility',
    text: 'You are registered at the reception, linked with your PPP ID, and seated with others of your age group.',
  },
  {
    title: 'Check-up and examination',
    text: 'Health staff record your medical history and vitals. A doctor then does a detailed physical examination and prescribes lab tests.',
  },
  {
    title: 'Free lab tests',
    text: 'Blood and other samples are taken during the same visit and tested at the nearest lab.',
  },
  {
    title: 'Reports, medicines and follow-up',
    text: 'Your reports reach you through your ASHA worker. In case of abnormal results, you get medicines or a referral to a specialist.',
  },
];

/** Key facts shown as tiles in the About panel. `icon` picks the drawing in the template. */
const ABOUT_FACTS: ReadonlyArray<{ icon: 'income' | 'senior' | 'repeat' | 'id' | 'records' | 'care'; text: string; tone: 'blue' | 'orange' | 'teal' | 'green' }> = [
  { icon: 'income', tone: 'blue', text: 'For families with an annual income of up to ₹3 lakh (earlier, up to ₹1.8 lakh) and' },
  { icon: 'senior', tone: 'orange', text: 'For everyone aged 70 and above, whatever their family income' },
  { icon: 'repeat', tone: 'teal', text: 'A free check-up with lab tests, and a repeat check-up two years later' },
  { icon: 'id', tone: 'green', text: 'Linked to the Parivar Pehchan Patra (PPP) ID, to facilitate easy retrieval of beneficiary data' },
  { icon: 'records', tone: 'blue', text: 'The patient records are kept safely in the e-Upchaar system' },
  { icon: 'care', tone: 'orange', text: 'Treatment, or a referral to a specialist, in case of an abnormal lab report' },
];


/** Plus signs and hearts that drift up through the hero. `x` is the left position in %. */
const FLOATERS: ReadonlyArray<{ x: number; size: number; dur: number; delay: number; glyph: string }> = [
  { x: 5, size: 18, dur: 16, delay: 3, glyph: '+' },
  { x: 13, size: 26, dur: 22, delay: 9, glyph: '♥' },
  { x: 23, size: 14, dur: 18, delay: 14, glyph: '+' },
  { x: 34, size: 20, dur: 24, delay: 6, glyph: '+' },
  { x: 46, size: 16, dur: 20, delay: 12, glyph: '♥' },
  { x: 57, size: 24, dur: 17, delay: 1, glyph: '+' },
  { x: 68, size: 14, dur: 23, delay: 8, glyph: '♥' },
  { x: 79, size: 22, dur: 19, delay: 15, glyph: '+' },
  { x: 90, size: 18, dur: 21, delay: 4, glyph: '+' },
];

const PAGE_SIZE = 3;

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, DatePipe, CountUpDirective, RevealDirective],
  templateUrl: './home.page.html',
  styleUrl: './home.page.css',
  host: { '(document:keydown.escape)': 'closeStory()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  private readonly api = inject(SuccessStoriesService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly zone = inject(NgZone);
  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly nav = NAV;
  readonly stats = STATS;
  readonly steps = STEPS;
  readonly aboutFacts = ABOUT_FACTS;
  readonly floaters = FLOATERS;
  readonly leaders = LEADERS;
  readonly year = new Date().getFullYear();

  readonly ageLabel = ageLabel;
  readonly excerpt = excerpt;
  readonly toneFor = toneFor;

  readonly hero = viewChild<ElementRef<HTMLElement>>('hero');
  readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');
  readonly main = viewChild<ElementRef<HTMLElement>>('main');

  /** Signed-in staff get a shortcut to their dashboard instead of the login button. */
  readonly loggedIn = computed(() => this.auth.currentUser() !== null);

  readonly scrolled = signal(false);
  readonly showTop = signal(false);
  readonly menuOpen = signal(false);
  readonly statsOn = signal(false);

  /* ───────────── Success stories ───────────── */

  readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  readonly stories = signal<PublicSuccessStory[]>([]);
  readonly district = signal('');
  /** Index of the set of three stories on screen. "View more" replaces the set, so the section stays one screen tall. */
  readonly page = signal(0);
  readonly selected = signal<PublicSuccessStory | null>(null);
  /** Position (0-100) of the before/after slider in the story pop-up. */
  readonly compare = signal(50);
  readonly skeletons = [0, 1, 2];

  readonly districts = computed(() =>
    [...new Set(this.stories().map((s) => s.district))].sort((a, b) => a.localeCompare(b)),
  );
  readonly filtered = computed(() => {
    const d = this.district();
    const all = this.stories();
    return d ? all.filter((s) => s.district === d) : all;
  });
  readonly pages = computed(() => Math.max(Math.ceil(this.filtered().length / PAGE_SIZE), 1));
  readonly visible = computed(() => this.filtered().slice(this.page() * PAGE_SIZE, (this.page() + 1) * PAGE_SIZE));
  readonly remaining = computed(() => Math.max(this.filtered().length - (this.page() + 1) * PAGE_SIZE, 0));

  private opener: HTMLElement | null = null;

  constructor() {
    this.loadStories();

    // Stop the page behind the pop-up from scrolling, and focus the close button when it opens.
    effect(() => {
      const open = this.selected() !== null;
      this.doc.body.style.overflow = open ? 'hidden' : '';
      if (open) {
        queueMicrotask(() => setTimeout(() => this.closeButton()?.nativeElement.focus(), 0));
      }
    });

    this.destroyRef.onDestroy(() => {
      this.doc.body.style.overflow = '';
    });

    afterNextRender(() => this.listen());
  }

  /**
   * Scroll progress, the "back to top" button and the hero spotlight. These listeners run outside
   * Angular's change detection and write straight to CSS variables, so scrolling stays smooth.
   */
  private listen(): void {
    const win = this.doc.defaultView;
    if (!win) return;
    const reduce = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const hostEl = this.host.nativeElement;
    let queued = false;

    const update = () => {
      queued = false;
      const max = this.doc.documentElement.scrollHeight - win.innerHeight;
      const y = win.scrollY;
      hostEl.style.setProperty('--progress', String(max > 0 ? Math.min(y / max, 1) : 0));
      const past = y > 8;
      const far = y > 700;
      if (past !== this.scrolled()) this.zone.run(() => this.scrolled.set(past));
      if (far !== this.showTop()) this.zone.run(() => this.showTop.set(far));
    };
    const onScroll = () => {
      if (!queued) {
        queued = true;
        win.requestAnimationFrame(update);
      }
    };

    this.zone.runOutsideAngular(() => {
      win.addEventListener('scroll', onScroll, { passive: true });
      win.addEventListener('resize', onScroll, { passive: true });
      update();

      const heroEl = this.hero()?.nativeElement;
      if (heroEl && !reduce) {
        const onMove = (e: PointerEvent) => {
          const r = heroEl.getBoundingClientRect();
          heroEl.style.setProperty('--mx', `${e.clientX - r.left}px`);
          heroEl.style.setProperty('--my', `${e.clientY - r.top}px`);
        };
        heroEl.addEventListener('pointermove', onMove, { passive: true });
        this.destroyRef.onDestroy(() => heroEl.removeEventListener('pointermove', onMove));
      }
    });

    this.destroyRef.onDestroy(() => {
      win.removeEventListener('scroll', onScroll);
      win.removeEventListener('resize', onScroll);
    });
  }

  loadStories(): void {
    this.state.set('loading');
    this.api
      .getPublished()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          const sorted = [...rows].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
          this.stories.set(sorted);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  pickDistrict(name: string): void {
    this.district.set(name);
    this.page.set(0);
  }

  showMore(): void {
    this.page.update((n) => n + 1);
  }

  showPrevious(): void {
    this.page.update((n) => Math.max(n - 1, 0));
  }

  showFirst(): void {
    this.page.set(0);
  }

  openStory(story: PublicSuccessStory, event: Event): void {
    this.opener = event.currentTarget as HTMLElement;
    this.compare.set(50);
    this.selected.set(story);
  }

  closeStory(): void {
    if (this.selected() === null) return;
    this.selected.set(null);
    this.opener?.focus();
    this.opener = null;
  }

  onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeStory();
  }

  /** The pop-up has a few focusable controls; Tab cycles between them without leaving the pop-up. */
  keepFocus(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const card = (event.currentTarget as HTMLElement).querySelector<HTMLElement>('.modal__card');
    const items = Array.from(card?.querySelectorAll<HTMLElement>('button, input, [href]') ?? []);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = this.doc.activeElement;
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  onCompare(event: Event): void {
    this.compare.set(Number((event.target as HTMLInputElement).value));
  }

  paragraphs(story: PublicSuccessStory): string[] {
    return story.treatment.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  }

  /* ───────────── Page behaviour ───────────── */

  private prefersReducedMotion(): boolean {
    return this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }

  /** Smooth scroll to a section. Real links would break the app's hash routing. */
  scrollTo(id: string): void {
    this.menuOpen.set(false);
    // Going to "About" from the menu or footer also opens it.
    this.doc.getElementById(id)?.scrollIntoView({ behavior: this.prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  scrollTop(): void {
    this.doc.defaultView?.scrollTo({ top: 0, behavior: this.prefersReducedMotion() ? 'auto' : 'smooth' });
  }

  skipToContent(): void {
    const el = this.main()?.nativeElement;
    el?.focus();
    el?.scrollIntoView({ block: 'start' });
  }
}
