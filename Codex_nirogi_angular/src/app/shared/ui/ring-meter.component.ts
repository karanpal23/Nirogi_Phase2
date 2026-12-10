import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const RADIUS = 42;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

@Component({
  selector: 'app-ring-meter',
  standalone: true,
  templateUrl: './ring-meter.component.html',
  styleUrl: './ring-meter.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RingMeterComponent {
  /** 0-100 */
  readonly value = input.required<number>();
  readonly label = input('');

  readonly circumference = CIRCUMFERENCE;

  readonly clamped = computed(() => Math.max(0, Math.min(100, this.value())));
  readonly dashOffset = computed(() => CIRCUMFERENCE * (1 - this.clamped() / 100));
}
