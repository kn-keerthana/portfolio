import { certifications, contacts, education, profile, projects, skillGroups } from '../../core/portfolio.content';
import { guilloche, strokeStrands } from '../../core/guilloche';

/** Paints the resume onto canvases that become the printed sheet in the 3D scene. */
export interface SheetPanel { id: string; label: string; canvas: HTMLCanvasElement; }
/** Places on the sheet that are links, in canvas pixels. Real anchors are laid over them. */
export interface SheetLink { label: string; href: string; out: boolean; panel: string; x: number; y: number; w: number; h: number; }
export const sheetLinks: SheetLink[] = [];
/** Where the first name is printed, as shares of the sheet's width. The hero lands on this. */
export const printedName = { x: 0.085, width: 0.83, top: 0, height: 0 };

const INK = '#10172b';
const SOFT = '#46506b';
/** The scene's shader turns this exact blue into holographic foil. */
const FOIL = '#6272e8';
const DISPLAY = '"Anybody Variable"';
const TEXT = '"Piazzolla Variable"';

class Pen {
  y = 0;
  constructor(readonly ctx: CanvasRenderingContext2D, readonly w: number, readonly u: number, readonly m: number) {}

  display(size: number, stretch: string, weight = 800) { this.ctx.font = `${weight} ${stretch} ${size * this.u}px ${DISPLAY}`; }
  text(size: number, weight = 440, italic = false) { this.ctx.font = `${italic ? 'italic ' : ''}${weight} ${size * this.u}px ${TEXT}`; }

  /** Draws a line squeezed or stretched to an exact width. */
  fit(str: string, x: number, width: number, height: number) {
    const { ctx } = this;
    const m = ctx.measureText(str);
    const cap = ctx.measureText('H').actualBoundingBoxAscent;
    ctx.save();
    ctx.translate(x, this.y + height);
    ctx.scale(width / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft), height / cap);
    ctx.fillText(str, m.actualBoundingBoxLeft, 0);
    ctx.restore();
    this.y += height;
  }

  para(str: string, x: number, width: number, leading: number, draw = true) {
    const words = str.split(' ');
    let line = '';
    const flush = () => { this.y += leading * this.u; if (draw) this.ctx.fillText(line, x, this.y); };
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (this.ctx.measureText(next).width > width && line) { flush(); line = w; } else line = next;
    }
    if (line) flush();
  }

  /** A line of text, or nothing at all when there is no value. */
  field(value: string, x: number, width: number, size: number, weight = 440, after = 14) {
    if (!value) return;
    this.text(size, weight); this.ctx.fillStyle = INK; this.para(value, x, width, size * 1.3); this.gap(after);
  }
  gap(n: number) { this.y += n * this.u; }
  rule(x: number, width: number, thick = 2) { this.ctx.fillStyle = INK; this.ctx.fillRect(x, this.y, width, thick * this.u); this.y += thick * this.u; }
}

type Draw = (p: Pen, narrow: boolean) => void;

const intro: Draw = (p, narrow) => {
  const { ctx, w, m, u } = p;
  const inner = w - m * 2;
  p.gap(110);
  ctx.save();
  ctx.strokeStyle = FOIL; ctx.lineWidth = 1.5 * u; ctx.globalAlpha = 0.75;
  const r = narrow ? w * 0.36 : w * 0.31;
  strokeStrands(ctx, guilloche(profile.name, 12), w - r * 0.82, r * 0.9 + 60 * u, r);
  ctx.restore();
  ctx.fillStyle = INK;
  const [first, ...rest] = profile.name.split(' ');
  p.gap(narrow ? 170 : 290);
  p.display(200, 'condensed', 850);
  printedName.top = p.y / w;
  // One letter per equal cell, exactly as the folded hero leaves them.
  const cell = (w * printedName.width) / first.length, nameTop = p.y;
  [...first.toUpperCase()].forEach((l, i) => { p.y = nameTop; p.fit(l, m + i * cell + 2, cell - 4, (narrow ? 150 : 250) * u); });
  printedName.height = p.y / w - printedName.top;
  p.gap(24);
  const top = p.y;
  p.display(200, 'ultra-expanded', 850);
  p.fit(rest.join(' '), m, inner * 0.4, 96 * u);
  p.y = top;
  p.display(200, 'condensed', 850);
  p.fit(profile.role, m + inner * 0.47, inner * 0.53, 96 * u);
  p.gap(44); p.rule(m, inner, 3); p.gap(18);
  p.text(39, 430);
  p.para(profile.intro, m, inner, 51);
  p.gap(26);
  // Links: one per line on phones, two by two otherwise.
  const size = narrow ? 33 : 31, line = narrow ? 58 : 54, across = narrow ? 1 : 2, start = p.y;
  p.text(size, 620); ctx.fillStyle = INK;
  contacts.forEach((c, i) => {
    const x = m + (i % across) * inner * 0.52, base = start + (Math.floor(i / across) + 0.7) * line * u, wide = ctx.measureText(c.text).width;
    ctx.fillText(c.text, x, base); ctx.fillRect(x, base + 8 * u, wide, 2.4 * u);
    sheetLinks.push({ label: c.label, href: c.href, out: c.out, panel: 'intro', x, y: base - size * u, w: wide, h: (size + 14) * u });
  });
  p.y = start + Math.ceil(contacts.length / across) * line * u;
  p.gap(70);
};

const heading = (p: Pen, a: string, stretch: string, width: number, h: number) => {
  p.ctx.fillStyle = INK; p.display(200, stretch, 850); p.fit(a, p.m, width, h * p.u);
};

const study: Draw = (p, narrow) => {
  const { ctx, w, m, u } = p; const inner = w - m * 2;
  p.gap(80); heading(p, 'Education', 'ultra-expanded', inner, 104); p.gap(36);
  for (const e of education) {
    p.field(e.degree, m, inner, 46, 660, 4); p.field(e.college, m, inner, 35, 460, 2); p.field(e.school, m, inner, 30, 420, 2); p.field(e.years, m, inner, 30, 420, 30);
    if (e.cgpa) {
      const top = p.y; ctx.fillStyle = FOIL; p.display(300, 'condensed', 900); p.fit(e.cgpa, m, inner * (narrow ? 0.5 : 0.42), 260 * u);
      const bottom = p.y; p.y = Math.max(top, bottom - 62 * u); ctx.fillStyle = INK; p.display(62, 'normal', 800); p.para('CGPA', m + inner * (narrow ? 0.56 : 0.47), inner, 62); p.y = bottom;
    }
    p.gap(30);
  }
  p.gap(50);
};

const stack: Draw = (p, narrow) => {
  const { ctx, w, m, u } = p; const inner = w - m * 2;
  p.gap(80); heading(p, 'Technical skills', 'normal', inner, 118); p.gap(34);
  skillGroups.forEach((c, i) => {
    p.rule(m, inner, i ? 1.5 : 3);
    const top = p.y; p.gap(12);
    p.text(35, 460); ctx.fillStyle = SOFT; p.para(c.name, m, inner, 46);
    const end = p.y;
    if (!narrow) p.y = top + 12 * u;
    const x = narrow ? m : m + inner * 0.32, width = narrow ? inner : inner * 0.68;
    ctx.fillStyle = INK; p.display(41, 'normal', 640);
    p.para(c.skills.join(', '), x, width, 49);
    p.y = Math.max(end, p.y); p.gap(26);
  });
  p.gap(60);
};

const work: Draw = (p, narrow) => {
  const { ctx, w, m, u } = p; const inner = w - m * 2;
  p.gap(80); heading(p, 'Projects', 'ultra-condensed', inner * 0.58, 230); p.gap(84);
  projects.forEach((pr, i) => {
    if (i) { p.rule(m, inner, 1.5); p.gap(16); }
    p.text(42, 700); ctx.fillStyle = INK; p.para(pr.title, m, inner, 47);
    p.gap(4); p.display(22, 'expanded', 560); ctx.fillStyle = SOFT; p.para(pr.stack.join(', '), m, inner, 33); p.gap(8);
    const dent = 30 * u;
    pr.points.forEach((t) => {
      ctx.fillStyle = INK; ctx.fillRect(m, p.y + 27 * u, 12 * u, 3 * u);
      p.text(29, 430); ctx.fillStyle = '#28324d'; p.para(t, m + dent, inner * (narrow ? 1 : 0.94) - dent, 38); p.gap(9);
    });
    p.gap(30);
  });
  p.gap(40);
};

const certs: Draw = (p) => {
  const { ctx, w, m, u } = p; const inner = w - m * 2;
  p.gap(80); heading(p, 'Certifications', 'condensed', inner, 140); p.gap(24);
  certifications.forEach((c, i) => { p.rule(m, inner, i ? 1.5 : 3); p.field(c.title, m, inner, 33, 600, 0); p.field(c.from, m, inner, 27, 420, 0); p.gap(16); });
  p.gap(40);
  ctx.save(); ctx.strokeStyle = FOIL; ctx.lineWidth = 1.4 * u; const r = inner * 0.15;
  strokeStrands(ctx, guilloche('K N', 10), w - m - r, p.y + r, r); ctx.restore();
  p.y += r * 2; p.gap(40);
};

/** The last strip: still rolled up while the resume is read. Set in the serif, light and large. */
const contact: Draw = (p, narrow) => {
  const { ctx, w, m, u } = p; const inner = w - m * 2;
  p.gap(100); p.text(170, 330); ctx.fillStyle = INK; p.gap(120); ctx.fillText('Contact', m + inner * 0.11 - 6 * u, p.y); p.gap(60);
  // Set in from the edges, so that the thumbs holding the strip never cover a line.
  const x = m + inner * 0.11, size = narrow ? 44 : 60, line = narrow ? 88 : 112;
  contacts.forEach((c) => {
    p.text(size, 440); ctx.fillStyle = INK; const wide = ctx.measureText(c.text).width;
    ctx.fillText(c.text, x, p.y + size * u); ctx.fillRect(x, p.y + size * 1.24 * u, wide, 2 * u);
    sheetLinks.push({ label: c.label, href: c.href, out: c.out, panel: 'contact', x, y: p.y, w: wide, h: size * 1.35 * u });
    p.gap(line);
  });
  p.gap(210);
};

/** Only sections that have something in them are printed. */
const PANELS: { id: string; label: string; draw: Draw }[] = [
  { id: 'intro', label: 'Introduction', draw: intro, show: true },
  { id: 'education', label: 'Education', draw: study, show: education.length > 0 },
  { id: 'skills', label: 'Technical skills', draw: stack, show: true },
  { id: 'projects', label: 'Projects', draw: work, show: projects.length > 0 },
  { id: 'certifications', label: 'Certifications', draw: certs, show: certifications.length > 0 },
  { id: 'contact', label: 'Contact', draw: contact, show: true },
].filter((p) => p.show);

export const sheetIndex = PANELS.map(({ id, label }) => ({ id, label }));

export function paintSheet(width: number, narrow: boolean): SheetPanel[] {
  const u = (width / 1400) * (narrow ? 1.62 : 1.12);
  return PANELS.map(({ id, label, draw }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    // First pass on a tiny-height canvas only measures; the second one is drawn at that height.
    let ctx = canvas.getContext('2d')!;
    canvas.height = 1;
    const measure = new Pen(ctx, width, u, width * 0.085);
    draw(measure, narrow);
    canvas.height = Math.ceil(measure.y);
    for (let i = sheetLinks.length - 1; i >= 0; i--) if (sheetLinks[i].panel === id) sheetLinks.splice(i, 1);
    ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#d3d7e3';
    ctx.fillRect(0, 0, width, canvas.height);
    draw(new Pen(ctx, width, u, width * 0.085), narrow);
    return { id, label, canvas };
  });
}
