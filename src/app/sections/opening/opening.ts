import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal, viewChild, viewChildren } from '@angular/core';
import { profile } from '../../core/portfolio.content';
import { Motion, clamp, ease } from '../../core/motion';
import { SectionNavigator } from '../../core/navigator';
import { Magnet } from '../../shared/directives';
import { ResumeText } from './resume-text';
import { Pleats } from './pleats';
import { SheetLink, paintSheet, printedName, sheetIndex, sheetLinks } from './sheet-painter';
import type { PaperScene } from './paper-scene';

/** Hero and resume share one stage: the page with the name folds down into the resume sheet. */
@Component({
  selector: 'app-opening',
  imports: [Magnet, ResumeText],
  templateUrl: './opening.html',
  styleUrl: './opening.css',
})
export class Opening {
  protected readonly profile = profile;
  protected readonly nav = inject(SectionNavigator);
  private motion = inject(Motion);

  protected readonly first = profile.name.split(' ')[0].toUpperCase();
  protected readonly letters = [...this.first];
  protected readonly rest = profile.name.split(' ').slice(1).join(' ');
  protected readonly panels = sheetIndex;

  protected readonly foldLength = signal(innerHeight);
  protected readonly sheetLength = signal(innerHeight * 4);
  protected readonly failed = signal(false);
  /** Scrolling spent rolling the resume up and opening the contact strip. */
  protected readonly endLength = computed(() => (this.failed() ? 0 : Math.round(this.stageHeight() * 1.3)));
  protected readonly trackHeight = computed(() => this.stageHeight() + this.foldLength() + this.sheetLength() + this.endLength());
  private readonly stageHeight = signal(innerHeight);
  protected readonly ready = signal(false);
  protected readonly flat = signal(false);
  protected readonly onSheet = signal(false);
  protected readonly panel = signal(0);
  protected readonly dragging = signal(false);

  private track = viewChild.required<ElementRef<HTMLElement>>('track');
  private stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private low = viewChild.required<ElementRef<HTMLElement>>('low');
  private canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private strips = viewChildren<ElementRef<HTMLElement>>('strip');
  private glyphs = viewChildren<ElementRef<SVGTextElement>>('glyph');
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('plain');
  private anchors = viewChildren<ElementRef<HTMLAnchorElement>>('anchor');
  protected readonly links = signal<SheetLink[]>([]);
  private sheetWidth = 1;
  private scene?: PaperScene;
  private dirty = true;
  private touched = false;

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const stage = this.stage().nativeElement;
      const pleats = new Pleats(this.strips().map((s) => s.nativeElement), this.glyphs().map((g) => g.nativeElement), this.motion.reduced());
      let W = 0, H = 0;
      const resize = () => {
        const w = stage.clientWidth, h = stage.clientHeight;
        if (w === W && h === H) return;
        const repaint = this.scene && (w < 700) !== (W < 700);
        W = w; H = h; this.stageHeight.set(h); this.foldLength.set(Math.round(h * 0.95));
        pleats.resize(w, h);
        pleats.lowHeight = this.low().nativeElement.offsetHeight;
        const px = Math.min(w * 0.77, h * 0.6);
        Object.assign(pleats.target, { left: (w - px) / 2, width: px });
        if (repaint) void this.buildScene(pleats, W, H); else if (this.scene) this.fitScene(pleats, W, H);
        this.dirty = true;
      };
      const ro = new ResizeObserver(resize); ro.observe(stage); resize();

      const fonts = Promise.all(['820 100px "Anybody Variable"', '430 40px "Piazzolla Variable"', 'italic 430 40px "Piazzolla Variable"'].map((f) => document.fonts.load(f)));
      fonts.catch(() => undefined).then(() => {
        pleats.lowHeight = this.low().nativeElement.offsetHeight;
        pleats.measure();
        // The 3D code is a separate download, started once the title is on its way open.
        setTimeout(() => void this.buildScene(pleats, W, H), this.motion.reduced() ? 0 : 500);
      });

      addEventListener('pointermove', this.touch, { passive: true, once: true });
      destroy.onDestroy(this.motion.add((dt) => {
        const box = this.track().nativeElement.getBoundingClientRect();
        if (box.bottom < -40) return;
        const y = -box.top;
        const fold = clamp(y / this.foldLength());
        pleats.fold = fold;
        const p = this.motion.pointer;
        if (fold < 1 || !this.ready()) pleats.frame(dt, this.touched ? { x: p.x, y: p.y } : null);
        const solid = this.ready() ? 1 - clamp((fold - 0.95) / 0.05) : 1;
        stage.style.setProperty('--fold', ease(fold).toFixed(4));
        stage.style.setProperty('--solid', solid.toFixed(3));
        stage.style.setProperty('--low', clamp(1 - fold * 3.2).toFixed(3));
        this.low().nativeElement.style.top = `${pleats.lowTop.toFixed(0)}px`;
        if (pleats.settled && !this.flat()) this.flat.set(true);
        this.onSheet.set(fold > 0.985 && this.ready());
        if (!this.scene) return;
        const enter = clamp((fold - 0.62) / 0.36);
        if (enter <= 0) return;
        const progress = clamp((y - this.foldLength()) / this.sheetLength());
        const end = clamp((y - this.foldLength() - this.sheetLength()) / (this.endLength() * 0.92));
        const key = `${end.toFixed(4)} ${enter.toFixed(3)} ${progress.toFixed(5)} ${p.x | 0} ${p.y | 0}`;
        if (key !== this.lastKey) { this.dirty = true; this.lastKey = key; }
        if (!this.dirty) return;
        this.scene.setEntrance(1 - Math.pow(1 - enter, 2));
        this.scene.setProgress(progress);
        this.scene.setEnd(end);
        this.scene.setPointer((p.x / W) * 2 - 1, 1 - (p.y / H) * 2);
        this.dirty = this.scene.frame(dt);
        this.panel.set(this.scene.panelAt());
        this.placeLinks(W, H);
      }));
      destroy.onDestroy(() => { ro.disconnect(); this.scene?.dispose(); });
      this.press = (v) => (pleats.press = v);
    });
  }
  private lastKey = '';
  private touch = () => (this.touched = true);
  protected press: (v: boolean) => void = () => undefined;

  private async buildScene(pleats: Pleats, W: number, H: number) {
    try {
      const { PaperScene } = await import('./paper-scene');
      this.scene?.dispose(); this.scene = undefined;
      const narrow = W < 700;
      this.sheetWidth = narrow ? 1000 : 1400;
      const scene = new PaperScene(this.canvas().nativeElement, paintSheet(this.sheetWidth, narrow), this.motion.reduced());
      this.links.set([...sheetLinks]);
      this.scene = scene;
      this.fitScene(pleats, W, H);
      await scene.loadHands('');
      this.ready.set(true); this.dirty = true;
    } catch (e) {
      // No WebGL, or a failed download: the text version takes the place of the sheet.
      console.warn('Resume sheet unavailable, showing text instead.', e);
      this.failed.set(true); this.sheetLength.set(0);
    }
  }
  private fitScene(pleats: Pleats, W: number, H: number) {
    const s = this.scene!;
    s.resize(W, H, Math.min(devicePixelRatio, W < 700 ? 1.75 : 2), W <= 1100 || H <= 520 ? 98 : 46);
    const top = s.screenY(printedName.top);
    pleats.target = { ...s.sheetPixels, nameTop: top, nameHeight: s.screenY(printedName.top + printedName.height) - top, inset: printedName.x };
    // One pixel of scrolling pulls exactly one pixel of paper.
    this.sheetLength.set(Math.round(s.scrollable() / s.pullPerPixel()));
  }

  /** Keeps a real anchor over each link printed on the paper, wherever the paper has moved to. */
  private placeLinks(W: number, H: number) {
    const w = this.sheetWidth, foot = H - 60;
    this.links().forEach((l, i) => {
      const el = this.anchors()[i]?.nativeElement; if (!el) return;
      const top = this.scene!.startOf(sheetIndex.findIndex((p) => p.id === l.panel));
      const a = this.scene!.place(l.x / w, top + l.y / w, W, H), b = this.scene!.place((l.x + l.w) / w, top + (l.y + l.h) / w, W, H);
      el.style.visibility = a.open && b.open && a.y > 0 && b.y < foot ? 'visible' : 'hidden';
      el.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px)`;
      el.style.width = `${(b.x - a.x).toFixed(1)}px`; el.style.height = `${(b.y - a.y).toFixed(1)}px`;
    });
  }

  protected goPanel(i: number) {
    if (!this.scene) return;
    if (this.panels[i].id === 'contact') { void this.nav.go('contact'); return; }
    const top = this.track().nativeElement.getBoundingClientRect().top + scrollY;
    const y = top + this.foldLength() + this.scene.progressOf(i) * this.sheetLength();
    scrollTo({ top: i ? y : top + this.foldLength(), behavior: this.motion.reduced() ? 'instant' : 'smooth' });
  }

  /** With a mouse, the paper can be pulled by hand. Touch already scrolls. */
  protected grab(e: PointerEvent) {
    if (e.pointerType !== 'mouse' || e.button) return;
    let last = e.clientY, v = 0; this.dragging.set(true);
    const move = (m: PointerEvent) => { v = last - m.clientY; last = m.clientY; scrollBy({ top: v, behavior: 'instant' }); };
    const up = () => {
      removeEventListener('pointermove', move); this.dragging.set(false);
      if (this.motion.reduced()) return;
      const stop = this.motion.add((dt) => { v *= Math.exp(-dt * 4.5); scrollBy({ top: v, behavior: 'instant' }); if (Math.abs(v) < 0.6) stop(); });
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up, { once: true });
  }

  protected openPlain() { this.dialog().nativeElement.showModal(); }
  protected closePlain(e?: Event) { if (!e || e.target === this.dialog().nativeElement) this.dialog().nativeElement.close(); }
}
