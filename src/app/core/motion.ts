import { Injectable, NgZone, inject, signal } from '@angular/core';

type Tick = (dt: number, now: number) => void;

/** One animation loop for the whole site, plus the visitor's motion and pointer settings. */
@Injectable({ providedIn: 'root' })
export class Motion {
  private zone = inject(NgZone);
  private query = matchMedia('(prefers-reduced-motion: reduce)');
  readonly reduced = signal(this.query.matches);
  readonly finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  readonly pointer = { x: innerWidth / 2, y: innerHeight / 2 };

  private ticks = new Set<Tick>();
  private raf = 0;
  private last = 0;

  constructor() {
    this.query.addEventListener('change', (e) => this.reduced.set(e.matches));
    addEventListener('pointermove', (e) => { this.pointer.x = e.clientX; this.pointer.y = e.clientY; }, { passive: true });
  }

  /** Runs `fn` every frame until the returned function is called. */
  add(fn: Tick): () => void {
    this.ticks.add(fn);
    if (!this.raf) this.zone.runOutsideAngular(() => { this.last = performance.now(); this.raf = requestAnimationFrame(this.loop); });
    return () => this.ticks.delete(fn);
  }
  private loop = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.ticks.forEach((t) => t(dt, now));
    this.raf = this.ticks.size ? requestAnimationFrame(this.loop) : 0;
  };
}

export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const ease = (t: number): number => { t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10); };
/** Frame-rate independent smoothing factor. */
export const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
