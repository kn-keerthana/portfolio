/**
 * Guilloché: the woven line pattern printed on banknotes and certificates.
 * Here the letters of a name set the wave numbers and envelopes, so each name
 * always draws the same figure and different names draw different ones.
 */
export type Strand = Float32Array; // x0,y0,x1,y1… inside a unit circle

export function guilloche(name: string, strands = 14, steps = 720): Strand[] {
  const words = name.toUpperCase().replace(/[^A-Z ]/g, '').split(/\s+/).filter(Boolean).slice(0, 4);
  if (!words.length) return [];
  const out: Strand[] = [];
  const total = words.reduce((n, w) => n + 1 + Math.sqrt(w.length), 0);
  let outer = 1;
  words.forEach((word) => {
    const band = (0.86 * (1 + Math.sqrt(word.length))) / total;
    const v = [...word].map((c) => c.charCodeAt(0) - 64);
    const sum = v.reduce((a, b) => a + b, 0);
    const petals = 5 + (sum % 8);
    const waves = petals * (2 + (v[0] % 3)) + 1;
    const mid = outer - band / 2;
    const depth = v.slice(0, 5).map((n, i) => ({ k: petals * (i + 1), a: (0.2 + n / 40) / (i + 1.6), p: (n * 0.7) % 6.28 }));
    const norm = depth.reduce((a, d) => a + d.a, 0) || 1;
    for (let s = 0; s < strands; s++) {
      const phase = (s / strands) * Math.PI * 2;
      const pts = new Float32Array((steps + 1) * 2);
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        let e = 0;
        for (const d of depth) e += d.a * Math.sin(d.k * t + d.p);
        const amp = band * (0.3 + 0.2 * (e / norm));
        const r = mid + amp * Math.sin(waves * t + phase);
        pts[i * 2] = r * Math.cos(t);
        pts[i * 2 + 1] = r * Math.sin(t);
      }
      out.push(pts);
    }
    outer -= band;
  });
  return out;
}

export function strokeStrands(ctx: CanvasRenderingContext2D, strands: Strand[], cx: number, cy: number, radius: number, upTo = 1): void {
  for (const s of strands) {
    const n = Math.max(2, Math.floor((s.length / 2) * upTo));
    ctx.beginPath();
    ctx.moveTo(cx + s[0] * radius, cy + s[1] * radius);
    for (let i = 1; i < n; i++) ctx.lineTo(cx + s[i * 2] * radius, cy + s[i * 2 + 1] * radius);
    ctx.stroke();
  }
}
