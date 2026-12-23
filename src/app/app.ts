import { Component, inject } from '@angular/core';
import { SectionNavigator } from './core/navigator';
import { Opening } from './sections/opening/opening';
import { Cursor } from './shared/cursor';
import { FoldedBar } from './shared/folded-bar';

@Component({
  selector: 'app-root',
  imports: [Opening, FoldedBar, Cursor],
  template: `
    <a class="skip" href="#contact" (click)="$event.preventDefault(); nav.go('contact')">Skip to contact</a>
    <main><app-opening /></main>
    <app-folded-bar />
    <app-cursor />
  `,
  styles: `
    .skip { position: fixed; z-index: 90; left: 1rem; top: -4rem; background: var(--silver); color: var(--night); padding: 0.6rem 1rem; }
    .skip:focus { top: 1rem; }
    main > * { display: block; }
  `,
})
export class App { protected readonly nav = inject(SectionNavigator); }
