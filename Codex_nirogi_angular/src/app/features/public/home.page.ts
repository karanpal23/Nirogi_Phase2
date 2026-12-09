import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-home',
  standalone: true,
  template: `<p>Public Home Page — placeholder</p>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {}
