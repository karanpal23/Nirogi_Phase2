import { Directive, ElementRef, LOCALE_ID, OnDestroy, effect, inject, input } from '@angular/core';

/**
 * Counts a number up (or down) to its new value, so figures ease in instead of snapping.
 * Usage: <strong [appCountUp]="total"></strong>. Whole numbers only.
 * Pass `countUpLocale="en-IN"` for Indian digit grouping (1,59,67,237).
 * Shows the final value straight away when the user prefers reduced motion.
 */
@Directive({ selector: '[appCountUp]', standalone: true })
export class CountUpDirective implements OnDestroy {
  readonly appCountUp = input.required<number>();
  readonly countUpLocale = input<string | undefined>(undefined);

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly appLocale = inject(LOCALE_ID);
  private readonly reduceMotion =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  private shown = 0;
  private frame = 0;

  constructor() {
    effect(() => this.animateTo(Number(this.appCountUp()) || 0));
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
  }

  private render(value: number): void {
    const locale = this.countUpLocale() ?? this.appLocale;
    this.el.textContent = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.round(value));
  }

  private animateTo(target: number): void {
    cancelAnimationFrame(this.frame);
    const from = this.shown;
    if (this.reduceMotion || from === target) {
      this.shown = target;
      this.render(target);
      return;
    }

    const duration = 1100;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      this.shown = from + (target - from) * eased;
      this.render(this.shown);
      if (t < 1) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }
}
