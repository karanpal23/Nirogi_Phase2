import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type MetricIcon = 'activity' | 'clock' | 'check-circle' | 'send';
export type MetricTone = 'primary' | 'success' | 'info' | 'warning';

@Component({
  selector: 'app-metric-card',
  standalone: true,
  templateUrl: './metric-card.component.html',
  styleUrl: './metric-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MetricCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly helper = input('');
  readonly icon = input<MetricIcon>('activity');
  readonly tone = input<MetricTone>('primary');
}
