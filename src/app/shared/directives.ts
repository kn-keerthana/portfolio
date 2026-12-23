import { DestroyRef, Directive, ElementRef, inject, input } from '@angular/core';
import { Motion, damp } from '../core/motion';

/** Leans an element towards the pointer when it comes close. */
@Directive({ selector: '[appMagnet]' })
export class Magnet {
  private el: HTMLElement = inject(ElementRef).nativeElement;
  private motion = inject(Motion);
  readonly appMagnet = input<number | ''>('');

  constructor() {
    if (!this.motion.finePointer) return;
    const destroy = inject(DestroyRef);
    let stop: (() => void) | undefined; let x = 0, y = 0, tx = 0, ty = 0;
    const run = (dt: number) => {
      x += (tx - x) * damp(12, dt); y += (ty - y) * damp(12, dt);
      this.el.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
      if (!tx && !ty && Math.abs(x) + Math.abs(y) < 0.1) { this.el.style.translate = ''; stop?.(); stop = undefined; }
    };
    const pull = (e: PointerEvent) => {
      if (this.motion.reduced()) return;
      const r = this.el.getBoundingClientRect(); const k = Number(this.appMagnet()) || 0.28;
      tx = (e.clientX - (r.left - x + r.width / 2)) * k; ty = (e.clientY - (r.top - y + r.height / 2)) * k;
      stop ??= this.motion.add(run);
    };
    const release = () => { tx = ty = 0; };
    this.el.addEventListener('pointermove', pull); this.el.addEventListener('pointerleave', release);
    destroy.onDestroy(() => stop?.());
  }
}
