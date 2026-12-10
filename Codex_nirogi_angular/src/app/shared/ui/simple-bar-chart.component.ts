import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * orange/green/blue: single-hue solid fill for a one-series magnitude chart.
 * ordinal: fixed 6-step light->dark ramp for the CAT1-CAT6 age-band chart, where
 * position in the ramp (not the value) carries the category's order.
 */
export type ChartTone = 'orange' | 'green' | 'blue' | 'ordinal';

@Component({
  selector: 'app-simple-bar-chart',
  standalone: true,
  templateUrl: './simple-bar-chart.component.html',
  styleUrl: './simple-bar-chart.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SimpleBarChartComponent {
  readonly data = input<Array<{ label: string; value: number }>>([]);
  readonly ariaLabel = input('Aggregate chart');
  readonly tone = input<ChartTone>('orange');
  /** Shows a rank badge (1, 2, 3...) before each label - only meaningful for ranked lists. */
  readonly showRank = input(false);

  readonly normalizedData = computed(() => {
    const data = this.data();
    const max = Math.max(...data.map((item) => item.value), 1);
    return data.map((item) => ({ ...item, width: Math.max((item.value / max) * 100, item.value ? 6 : 0) }));
  });
}
