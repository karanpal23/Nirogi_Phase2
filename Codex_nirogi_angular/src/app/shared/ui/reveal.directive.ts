import { Directive, ElementRef, OnDestroy, OnInit, inject, output } from '@angular/core';

/**
 * Fades an element in the first time it scrolls into view.
 * Usage: <section appReveal>. Add `class="reveal"` styles in the host component's CSS:
 *   .reveal { opacity: 0; transform: translateY(18px); transition: ... }
 *   .reveal.is-visible { opacity: 1; transform: none; }
 * Emits `revealed` once. Without IntersectionObserver or with reduced motion, shows at once.
 */
@Directive({ selector: '[appReveal]', standalone: true, host: { class: 'reveal' } })
export class RevealDirective implements OnInit, OnDestroy {
  readonly revealed = output<void>();

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private observer: IntersectionObserver | null = null;

  ngOnInit(): void {
    const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || typeof IntersectionObserver === 'undefined') {
      this.show();
      return;
    }
    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) this.show();
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
    );
    this.observer.observe(this.el);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  private show(): void {
    this.el.classList.add('is-visible');
    this.observer?.disconnect();
    this.observer = null;
    this.revealed.emit();
  }
}
