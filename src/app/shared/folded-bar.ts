import { Component, computed, inject, signal } from '@angular/core';
import { SectionNavigator } from '../core/navigator';

/**
 * Navigation as the folded lower edge of the page. The panel you are on lies open; the
 * rest are pressed narrow. On small screens the edge unfolds into a full page.
 */
@Component({
  selector: 'app-folded-bar',
  host: { '(document:keydown.escape)': 'open.set(false)' },
  template: `
    <nav aria-label="Sections" class="bar" [class.idle]="!hovering()" (pointerenter)="hovering.set(true)" (pointerleave)="hovering.set(false)">
      @for (s of nav.stops; track s.id) {
        <button type="button" class="leaf" [class.on]="nav.current() === s.id" [attr.aria-current]="nav.current() === s.id ? 'true' : null" (click)="go(s.id)"><span>{{ s.label }}</span></button>
      }
    </nav>

    <div class="small">
      <button type="button" class="where" [attr.aria-expanded]="open()" aria-controls="unfolded" (click)="open.set(!open())">
        <span class="folds" aria-hidden="true">@for (s of nav.stops; track s.id) { <i [class.on]="nav.current() === s.id"></i> }</span>
        <span>{{ open() ? 'Close' : here() }}</span>
      </button>
    </div>
    <div id="unfolded" class="sheet" [class.open]="open()" [attr.inert]="open() ? null : ''">
      @for (s of nav.stops; track s.id; let i = $index) {
        <button type="button" [style.--i]="i" [class.on]="nav.current() === s.id" (click)="go(s.id)">{{ s.label }}</button>
      }
    </div>

    <div class="shutter" [class]="nav.shutter()" aria-hidden="true">
      @for (i of strips; track i) { <i [style.--i]="i" [style.--d]="i < 4 ? i : 8 - i"></i> }
      <b>{{ nav.destination() }}</b>
    </div>
  `,
  styles: `
    .bar, .small { position: fixed; z-index: 60; inset: auto 0 0 0; height: var(--bar); display: flex; background: rgb(10 16 32 / 0.985); box-shadow: 0 -1px 0 rgb(147 160 194 / 0.22); }
    .small { display: none; }
    .leaf, .where, .sheet button { font-family: var(--display); font-weight: 600; font-size: max(17px, 1rem); }
    .leaf {
      flex: 1 1 0; min-width: 0; overflow: hidden; padding: 0 14px; color: var(--steel); font-variation-settings: 'wdth' 60;
      background: linear-gradient(90deg, rgb(10 16 32 / 0.9), var(--ink) 40%, var(--fold)); 
      transition: flex-grow 0.6s var(--settle), font-variation-settings 0.6s var(--settle), color 0.3s;
    }
    .leaf:nth-child(even) { background: linear-gradient(90deg, var(--fold), var(--ink) 60%, rgb(10 16 32 / 0.9)); }
    .idle .leaf.on, .leaf:hover, .leaf:focus-visible { flex-grow: 2.4; color: var(--silver); font-variation-settings: 'wdth' 118; }
    .leaf.on { color: var(--silver); }
    .leaf:focus-visible { outline-offset: -5px; }

    .sheet { display: none; }
    @media (max-width: 760px) {
      .bar { display: none; } .small { display: flex; }
      .where { flex: 1; display: flex; align-items: center; gap: 14px; padding: 0 var(--edge); font-size: 17px; font-variation-settings: 'wdth' 100; }
      .folds { display: flex; height: 20px; gap: 2px; } .folds i { width: 5px; background: var(--slate); transition: width 0.5s var(--settle), background 0.4s; } .folds i.on { width: 20px; background: var(--silver); }
      .sheet { display: flex; flex-direction: column; position: fixed; z-index: 55; inset: 0 0 var(--bar); visibility: hidden; transition: visibility 0s 0.6s; perspective: 900px; }
      .sheet.open { visibility: visible; transition-delay: 0s; }
      .sheet button { flex: 1; padding: 0 var(--edge); font-size: min(14vw, 14vh); font-weight: 800; line-height: 1; color: var(--steel); background: var(--ink); font-variation-settings: 'wdth' 50; transform-origin: 50% 0; transform: rotateX(-90deg); transition: transform 0.45s var(--turn), font-variation-settings 0.7s var(--settle) 0.2s; transition-delay: calc((2 - var(--i)) * 18ms); }
      .sheet button:nth-child(even) { background: #17213d; transform-origin: 50% 0; }
      .sheet.open button { transform: none; font-variation-settings: 'wdth' 84; transition-delay: calc(var(--i) * 45ms); }
      .sheet button.on { color: var(--silver); font-variation-settings: 'wdth' 110; }
    }

    .shutter { position: fixed; inset: 0; z-index: 80; display: flex; visibility: hidden; }
    .shutter i { flex: 1; transform: scaleX(0); transform-origin: 0 50%; background: linear-gradient(90deg, #0c1428, #202c50); }
    .shutter i:nth-child(even) { transform-origin: 100% 50%; background: linear-gradient(90deg, #202c50, #0c1428); }
    .shutter b { position: absolute; left: var(--edge); bottom: calc(var(--bar) + 4vh); font: 850 clamp(3rem, 13vw, 13rem)/0.8 var(--display); font-variation-settings: 'wdth' 50; color: var(--silver); opacity: 0; }
    .shutter.closing, .shutter.opening { visibility: visible; }
    .shutter.closing i { transform: scaleX(1.02); transition: transform 0.42s var(--turn) calc(var(--d) * 28ms); }
    .shutter.closing b { opacity: 1; font-variation-settings: 'wdth' 105; transition: opacity 0.2s 0.15s, font-variation-settings 0.6s var(--settle) 0.1s; }
    .shutter.opening b { opacity: 0; font-variation-settings: 'wdth' 105; transition: opacity 0.18s; }
    .shutter.opening i { transform: scaleX(0); transition: transform 0.48s var(--turn) calc((4 - var(--d)) * 28ms); }
  `,
})
export class FoldedBar {
  protected readonly nav = inject(SectionNavigator);
  protected readonly hovering = signal(false);
  protected readonly open = signal(false);
  protected readonly strips = Array.from({ length: 9 }, (_, i) => i);
  protected readonly here = computed(() => this.nav.stops.find((s) => s.id === this.nav.current())?.label ?? '');
  protected go(id: string): void { this.open.set(false); void this.nav.go(id); }
}
