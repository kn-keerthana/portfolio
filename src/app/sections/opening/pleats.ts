import { clamp, damp, ease, lerp } from '../../core/motion';

const WIDTHS = [50, 75, 100, 125, 150];
const PRESS_HOLD = 5.5;

/**
 * The name, printed across a pleated sheet, one letter to a fold.
 * The folds share a fixed width: when the pointer opens one, the others close, and each
 * letter is redrawn at the width its fold allows. Scrolling closes all of them until the
 * page is exactly as wide as the resume sheet that takes over from it.
 */
export class Pleats {
  private width = 0; private height = 0;
  private advance: number[][] = [];
  private cap = 0.7;
  private weights: number[];
  private opened = 0; private started = false; private clock = 0;
  fold = 0;
  /** Where the sheet is, and where the name is printed on it. */
  target = { left: 0, width: 400, top: 30, nameTop: 180, nameHeight: 110, inset: 0.085 };
  press = false;
  /** Height of the text under the name, and where the name should leave room for it. */
  lowHeight = 200;
  bar = 46;
  lowTop = 0;
  settled = false;

  constructor(private strips: HTMLElement[], private glyphs: SVGTextElement[], private still: boolean) {
    this.weights = strips.map(() => 1);
  }

  /** Reads letter widths from the font at five settings, so any width in between can be solved. */
  measure() {
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = '820 200px "Anybody Variable"';
    this.cap = ctx.measureText('H').actualBoundingBoxAscent / 200;
    this.advance = this.glyphs.map((g) => {
      g.setAttribute('transform', ''); g.style.fontSize = '100px';
      return WIDTHS.map((w) => { g.style.fontVariationSettings = `'wdth' ${w}`; return g.getComputedTextLength() / 100; });
    });
    this.started = true;
    if (this.still) this.opened = 1;
  }
  resize(w: number, h: number) { this.width = w; this.height = h; }

  private solve(i: number, want: number): { wdth: number; scale: number } {
    const a = this.advance[i];
    if (want <= a[0]) return { wdth: 50, scale: want / a[0] };
    for (let k = 1; k < a.length; k++) if (want <= a[k]) return { wdth: lerp(WIDTHS[k - 1], WIDTHS[k], (want - a[k - 1]) / (a[k] - a[k - 1])), scale: 1 };
    return { wdth: 150, scale: want / a[a.length - 1] };
  }

  frame(dt: number, pointer: { x: number; y: number } | null) {
    this.clock += dt;
    if (this.started) this.opened = Math.min(1, this.opened + dt / 1.5);
    const open = this.started ? ease(this.opened) : 0;
    this.settled = this.opened >= 1;
    const n = this.strips.length; const { width: W, height: H } = this;
    const flat = W / n;
    // Closed bundle, then the full page, then the width of the resume.
    const bundle = Math.min(90, 18 + this.clock * 26);
    const f = this.still ? 0 : ease(this.fold);
    let total = lerp(bundle, W, open);
    total = lerp(total, this.target.width, f);
    const left = lerp((W - total) / 2, this.target.left, f);

    const spread = Math.max(flat * 1.15, 70);
    const influence = pointer && this.settled && !this.still ? 1 - f : 0;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * flat;
      const d = pointer ? (pointer.x - cx) / spread : 9;
      const gain = this.press ? PRESS_HOLD : 1.35;
      const goal = 1 + influence * gain * Math.exp(-d * d * (this.press ? 2.2 : 1));
      this.weights[i] += (goal - this.weights[i]) * damp(this.press ? 9 : 7, dt);
      sum += this.weights[i];
    }
    const tall = lerp(0.42, 1, open);
    const margin = Math.min(H * 0.05, 44), gap = Math.max(16, H * 0.03);
    const room = H - this.bar - this.lowHeight - margin - gap * 2;
    const full = Math.max(60, Math.min(room, H * 0.62, W < H ? W * 1.1 : W * 0.62));
    this.lowTop = margin + full + gap;
    let capH = full * tall;
    const top = lerp(lerp((H - capH) * 0.36, margin, open), this.target.nameTop, f);
    capH = lerp(capH, this.target.nameHeight, f);
    const size = capH / this.cap;
    const inset = total * this.target.inset * f;
    let x = left;
    for (let i = 0; i < n; i++) {
      const w = (total * this.weights[i]) / sum;
      const closed = clamp(1 - w / flat);
      const dir = i % 2 ? 1 : -1;
      const lean = dir * closed * (1 - f * 0.92) * 5.5;
      const s = this.strips[i].style;
      s.transform = `translate3d(${x.toFixed(2)}px,${lerp(((1 - tall) * H) / 2, this.target.top, f).toFixed(1)}px,0) skewY(${lean.toFixed(3)}deg)`;
      s.width = `${(w + 0.6).toFixed(2)}px`;
      s.height = `${(H * tall).toFixed(1)}px`;
      // Folds turn from night to paper one after another, from the middle outwards.
      const turned = this.still ? 0 : clamp((this.fold - 0.26 - Math.abs(i - (n - 1) / 2) * 0.05) / 0.09);
      s.setProperty('--turned', turned.toFixed(3));
      this.glyphs[i].style.setProperty('--turned', clamp(turned * 1.6 - 0.3).toFixed(3));
      s.setProperty('--shade', (closed * (1 - f * 0.78)).toFixed(3));
      if (this.advance.length) {
        const cell = lerp(w, w * (1 - this.target.inset * 2), f);
        const gutter = lerp(Math.min(w * 0.05, 7), 0.5, f);
        const { wdth, scale } = this.solve(i, (cell - gutter * 2) / size);
        const g = this.glyphs[i];
        g.style.fontSize = `${size.toFixed(1)}px`;
        g.style.fontVariationSettings = `'wdth' ${wdth.toFixed(1)}`;
        const mid = left + inset + (x - left) * (cell / w) + cell / 2;
        g.setAttribute('transform', `translate(${mid.toFixed(2)} ${(top + capH).toFixed(1)}) skewY(${lean.toFixed(3)}) scale(${scale.toFixed(4)} 1)`);
      }
      x += w;
    }
  }
}
