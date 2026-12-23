import { Injectable, inject, signal } from '@angular/core';
import { Motion } from './motion';

export interface Stop { id: string; label: string; }

/** Knows where the visitor is, and moves them. Long jumps happen behind a folding shutter. */
@Injectable({ providedIn: 'root' })
export class SectionNavigator {
  private motion = inject(Motion);
  readonly stops: Stop[] = [
    { id: 'top', label: 'Keerthana' },
    { id: 'resume', label: 'Resume' },
    { id: 'contact', label: 'Contact' },
  ];
  readonly current = signal('top');
  readonly shutter = signal<'open' | 'closing' | 'opening'>('open');
  readonly destination = signal('');
  private busy = false;

  constructor() {
    let queued = false;
    const read = () => {
      queued = false;
      const line = innerHeight * 0.45;
      let id = this.stops[0].id;
      for (const s of this.stops) { const el = document.getElementById(s.id); if (el && el.getBoundingClientRect().top <= line) id = s.id; }
      if (id !== this.current()) this.current.set(id);
    };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(read); } }, { passive: true });
  }

  async go(id: string): Promise<void> {
    const el = document.getElementById(id);
    if (!el || this.busy) return;
    const y = id === 'top' ? 0 : el.getBoundingClientRect().top + scrollY;
    await this.goTo(y, this.stops.find((s) => s.id === id)?.label ?? '');
    const target = el.querySelector<HTMLElement>('h2') ?? el;
    target.setAttribute('tabindex', '-1');
    target.style.outline = 'none';
    target.focus({ preventScroll: true });
  }

  async goTo(y: number, label = ''): Promise<void> {
    if (this.motion.reduced()) { scrollTo({ top: y, behavior: 'instant' }); return; }
    if (Math.abs(y - scrollY) < innerHeight * 1.2) { scrollTo({ top: y, behavior: 'smooth' }); return; }
    this.busy = true;
    this.destination.set(label);
    this.shutter.set('closing');
    await wait(560);
    scrollTo({ top: y, behavior: 'instant' });
    await wait(130);
    this.shutter.set('opening');
    await wait(620);
    this.shutter.set('open');
    this.busy = false;
  }
}
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
