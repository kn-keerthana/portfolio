import { Component, DestroyRef, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { Motion, damp } from '../core/motion';

/**
 * A ring that follows the normal pointer and opens over anything that responds.
 * The system pointer is never hidden; this is only an addition to it.
 */
@Component({
  selector: 'app-cursor',
  template: `
    @if (active) {
      <div #root class="cursor" [class.over]="over()" [class.down]="down()" [class.named]="label()" [class.hidden]="hidden()" aria-hidden="true"><i></i><span>{{ label() }}</span></div>
    }
  `,
  styles: `
    .cursor { position: fixed; z-index: 100; left: 0; top: 0; pointer-events: none; transition: opacity 0.2s; }
    .hidden { opacity: 0; }
    /* Light ring with a dark edge, so it shows on the night pages and on the paper. */
    i { position: absolute; width: 34px; height: 34px; margin: -17px; border-radius: 50%; border: 2.5px solid #e9ebf5; box-shadow: 0 0 0 1.5px #10172b, inset 0 0 0 1.5px #10172b; transition: scale 0.35s var(--settle), background 0.3s; }
    .over i { scale: 1.45; background: rgb(174 169 211 / 0.28); }
    .named i { scale: 1; background: none; } .down i { scale: 0.75; }
    span { position: absolute; left: 26px; top: 12px; padding: 0.15em 0.55em; background: #10172b; color: #e9ebf5; font: 640 15px/1.4 var(--display); font-variation-settings: 'wdth' 80; opacity: 0; transition: opacity 0.2s; }
    .named span { opacity: 1; }
  `,
})
export class Cursor {
  private motion = inject(Motion);
  protected readonly active = this.motion.finePointer;
  protected readonly over = signal(false);
  protected readonly down = signal(false);
  protected readonly hidden = signal(true);
  protected readonly label = signal('');
  private root = viewChild<ElementRef<HTMLElement>>('root');

  constructor() {
    const destroy = inject(DestroyRef);
    if (!this.active) return;
    afterNextRender(() => {
      const el = this.root()!.nativeElement; const p = this.motion.pointer; let x = p.x, y = p.y;
      destroy.onDestroy(this.motion.add((dt) => {
        const k = this.motion.reduced() ? 1 : damp(26, dt);
        x += (p.x - x) * k; y += (p.y - y) * k;
        el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      }));
      const look = (e: Event) => {
        const t = e.target as Element;
        this.label.set(t.closest<HTMLElement>('[data-cursor]')?.dataset['cursor'] ?? '');
        this.over.set(!!t.closest('a, button'));
        this.hidden.set(false);
      };
      document.addEventListener('pointerover', look);
      document.addEventListener('pointermove', () => this.hidden.set(false), { passive: true });
      addEventListener('pointerdown', () => this.down.set(true)); addEventListener('pointerup', () => this.down.set(false)); addEventListener('pointercancel', () => this.down.set(false));
      document.documentElement.addEventListener('pointerleave', () => this.hidden.set(true));
    });
  }
}
