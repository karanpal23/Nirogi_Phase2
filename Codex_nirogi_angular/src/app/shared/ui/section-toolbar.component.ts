import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export type SectionView = 'chart' | 'table';

/**
 * Right-side toolbar for dashboard stat panels: a chart/table view toggle plus a
 * download button. Kept intentionally dumb - state lives on the parent panel so
 * each section owns its own view mode and download payload.
 */
@Component({
  selector: 'app-section-toolbar',
  standalone: true,
  templateUrl: './section-toolbar.component.html',
  styleUrl: './section-toolbar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SectionToolbarComponent {
  readonly view = input.required<SectionView>();
  /** Section name announced to screen readers on the toggle and download controls. */
  readonly label = input.required<string>();
  /** Disables the download button when the section has no rows yet. */
  readonly canDownload = input<boolean>(true);

  readonly viewChange = output<SectionView>();
  readonly download = output<void>();
}
