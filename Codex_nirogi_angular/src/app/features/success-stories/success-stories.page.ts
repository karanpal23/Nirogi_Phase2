import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-success-stories',
  standalone: true,
  template: `<p>Success Stories Page — placeholder</p>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SuccessStoriesPage {}
