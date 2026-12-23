import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, DynamicDrawUsage, Group, LatheGeometry, Mesh, Object3D,
  PerspectiveCamera, Quaternion, Scene, ShaderMaterial, SkinnedMesh, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, Euler, Matrix4,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SheetPanel } from './sheet-painter';
import { handFragment, handVertex, sheetFragment, sheetVertex } from './paper-shaders';

/** Width of the sheet in world units. Hands are scaled to match a real 21 cm page. */
const SHEET_W = 2.1;
const COLS = 14;
/** Paper pulled by one full cycle of a hand, and the share of it spent gripping. */
const STROKE = 1.1;
const GRIP = 0.66;
const TABLE = 420;
const S_MIN = -4.2;
const S_MAX = 4.2;

type Side = 1 | -1;
interface Hand { side: Side; root: Group; bones: Record<string, Object3D>; rest: Record<string, Quaternion>; }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };

export class PaperScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(26, 1, 0.1, 40);
  private uniforms = {
    uLight: { value: new Vector2(0.2, 0.3) },
    uShow: { value: 0 },
    uScroll: { value: 0 },
    /** Where, along the print, the paper leaves one roll and enters the other. */
    uRolls: { value: new Vector2(-99, 999) },
    /** Both thumbs as segments in view space: root and tip of each. */
    uThumb: { value: [new Vector3(9, 9, 9), new Vector3(9, 9, 9), new Vector3(9, 9, 9), new Vector3(9, 9, 9)] },
    uPress: { value: new Vector2(1, 1) },
  };
  private strips: { mesh: Mesh; geo: BufferGeometry; start: number; length: number; rows: number }[] = [];
  private hands: Hand[] = [];
  private stage = new Group();
  private curve = new Float32Array((TABLE + 1) * 3); // y, z, angle
  private offset = 0; private target = 0; private velocity = 0; private activity = 0;
  private light = new Vector2(0.2, 0.3); private lightTo = new Vector2(0.2, 0.3);
  private enter = 0; private bend = 0;
  private from = 0; private to = 1;
  readonly stops: number[] = [];
  /** Sheet edges in CSS pixels, so the hero can fold down onto the same place. */
  sheetPixels = { left: 0, width: 0, top: 0 };
  screenY: (share: number) => number = () => 0;
  viewTop = 1.5;

  constructor(private canvas: HTMLCanvasElement, private panels: SheetPanel[], private still = false) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.scene.add(this.stage);
    this.buildSheet();
  }

  private buildSheet() {
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    let start = 0;
    this.panels.forEach((p) => {
      const length = (p.canvas.height / p.canvas.width) * SHEET_W;
      const rows = Math.ceil(length / 0.045);
      const geo = new BufferGeometry();
      const n = (rows + 1) * (COLS + 1);
      const pos = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage);
      const nor = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage);
      const uv = new Float32Array(n * 2);
      const index: number[] = [];
      for (let r = 0; r <= rows; r++) for (let c = 0; c <= COLS; c++) {
        const i = r * (COLS + 1) + c;
        uv[i * 2] = c / COLS; uv[i * 2 + 1] = 1 - r / rows;
        if (r < rows && c < COLS) { const a = i, b = i + 1, d = i + COLS + 1, e = d + 1; index.push(a, d, b, b, d, e); }
      }
      geo.setAttribute('position', pos); geo.setAttribute('normal', nor);
      geo.setAttribute('uv', new BufferAttribute(uv, 2)); geo.setIndex(index);
      const map = new CanvasTexture(p.canvas);
      map.colorSpace = SRGBColorSpace; map.anisotropy = aniso;
      const mat = new ShaderMaterial({
        vertexShader: sheetVertex, fragmentShader: sheetFragment, side: DoubleSide, transparent: true,
        uniforms: { ...this.uniforms, uMap: { value: map }, uStart: { value: start }, uLength: { value: length } },
      });
      const mesh = new Mesh(geo, mat); mesh.frustumCulled = false;
      this.stage.add(mesh);
      this.strips.push({ mesh, geo, start, length, rows });
      this.stops.push(start);
      start += length;
    });
    this.length = start;
  }
  private length = 0;

  async loadHands(base: string): Promise<void> {
    const loader = new GLTFLoader();
    const [l, r] = await Promise.all([loader.loadAsync(`${base}models/left.glb`), loader.loadAsync(`${base}models/right.glb`)]);
    this.addHand(l.scene, -1); this.addHand(r.scene, 1);
    this.renderer.compile(this.scene, this.camera);
  }

  private addHand(model: Group, side: Side) {
    const bones: Record<string, Object3D> = {};
    let mesh!: SkinnedMesh;
    model.updateMatrixWorld(true);
    model.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) mesh = o as SkinnedMesh; else if (o.name.includes('-') || o.name === 'wrist') bones[o.name] = o; });
    // The model ships with loose joints. Chain them so that bending a knuckle carries the fingertip.
    for (const f of ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger', 'thumb']) {
      const seq = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map((j) => bones[`${f}-${j}`]).filter(Boolean);
      bones['wrist'].attach(seq[0]);
      for (let i = 1; i < seq.length; i++) seq[i - 1].attach(seq[i]);
    }
    mesh.material = new ShaderMaterial({ vertexShader: handVertex, fragmentShader: handFragment, uniforms: { ...this.uniforms, uCuff: { value: 0 } } });
    mesh.frustumCulled = false;
    const rest: Record<string, Quaternion> = {};
    for (const k in bones) rest[k] = bones[k].quaternion.clone();
    const root = new Group();
    const fit = new Group();
    fit.scale.setScalar(10.5);
    // Origin moves to the crease between thumb and index finger, where the page edge sits.
    model.position.set(-0.012, 0.012, 0.012);
    fit.add(model); fit.add(this.cuff());
    root.add(fit);
    this.stage.add(root);
    this.hands.push({ side, root, bones, rest });
  }

  /** A pleated sleeve; the same folds as the opening title. */
  private cuff(): Mesh {
    const pts: Vector2[] = [];
    for (let i = 0; i <= 46; i++) {
      const t = i / 46;
      pts.push(new Vector2(0.0335 + t * 0.012 + (i % 2 ? 0.0016 : -0.0008), t * 0.2));
    }
    const geo = new LatheGeometry(pts, 40);
    const mat = new ShaderMaterial({ vertexShader: handVertex, fragmentShader: handFragment, side: DoubleSide, uniforms: { ...this.uniforms, uCuff: { value: 1 } } });
    const m = new Mesh(geo, mat);
    m.scale.set(0.82, 1, 1.08);
    m.position.set(0.0262, 0.052, 0.022);
    m.rotation.set(0.02, 0, -0.06);
    m.frustumCulled = false;
    return m;
  }

  private bendJoint(h: Hand, name: string, x: number, y: number, z: number) {
    const b = h.bones[name];
    if (!b) return;
    // Rotate about axes of the hand itself, not of the joint, so that numbers read the same for every finger.
    const parentQ = tmpQ.identity();
    let o = b.parent;
    while (o && o !== h.root.children[0]) { parentQ.premultiply(o.quaternion); o = o.parent; }
    const s = h.side;
    const q = tmpQ2.setFromEuler(tmpE.set(x, y * s, z * s));
    const inv = tmpQ3.copy(parentQ).invert();
    b.quaternion.copy(inv.multiply(q).multiply(parentQ)).multiply(h.rest[name]);
  }

  private poseHand(h: Hand, open: number) {
    for (const k in h.rest) h.bones[k].quaternion.copy(h.rest[k]);
    const c = (n: string, j: string) => `${n}-finger-phalanx-${j}`;
    // Fingers lie flat behind the sheet, each a little less extended than the last.
    (['index', 'middle', 'ring', 'pinky'] as const).forEach((f, i) => {
      const lift = -open * 0.1;
      this.bendJoint(h, c(f, 'proximal'), [0.02, 0.0, -0.02, -0.06][i], 0, 0.16 + i * 0.1 + lift);
      this.bendJoint(h, c(f, 'intermediate'), 0, 0, 0.16 + i * 0.1);
      this.bendJoint(h, c(f, 'distal'), 0, 0, 0.1 + i * 0.05);
    });
    // The thumb comes across the front and presses down.
    this.bendJoint(h, 'thumb-metacarpal', -0.22, 0, -0.46 - open * 0.12);
    this.bendJoint(h, 'thumb-phalanx-proximal', -0.42 + open * 0.1, 0, -0.1 - open * 0.1);
    this.bendJoint(h, 'thumb-phalanx-distal', -0.3 + open * 0.2, 0, 0.36 - open * 0.3);
  }

  setRange(from: number, to: number) { this.from = from; this.to = to; }
  setProgress(p: number) { this.target = this.from + clamp(p) * (this.travel() - this.from); }
  /** 0 while reading; 1 once the resume is rolled up and the contact strip lies open. */
  private end = 0; private endTo = 0;
  setEnd(e: number) { this.endTo = clamp(e); }
  /** Rolls as arc positions relative to the grip: everything above `top` and below `low` is wound up. */
  private rollTop = 99; private rollLow = -99; private radiusTop = 0.2; private radiusLow = 0.2;
  private get tail() { return this.stops[this.stops.length - 1]; }
  /** The reading ends when the last, still rolled part hangs just inside the bottom of the view. */
  private travel() { return this.tail + 0.12 - this.viewTop + this.foot + 1.0; }
  private updateRolls() {
    const e = smooth(this.end), strip = this.length - this.tail;
    this.rollLow = this.offset - (this.tail + 0.12 + (strip - 0.34) * e);
    this.radiusLow = 0.2 - 0.12 * e;
    const rest = strip / 2 + 0.24;
    this.rollTop = this.end > 0.001 ? this.viewTop + 1.6 + (rest - this.viewTop - 1.6) * smooth(this.end * 1.05) : 99;
    this.radiusTop = 0.12 + 0.11 * e;
    this.uniforms.uRolls.value.set(this.end > 0.001 ? this.offset - this.rollTop : -99, this.offset - this.rollLow);
  }
  /** Like `sample`, but paper past either limit is wound into a spiral that starts on the sheet's own tangent. */
  private wind(s: number, out: { y: number; z: number; a: number }) {
    const up = s > this.rollTop;
    if (!up && s >= this.rollLow) return this.sample(s, out);
    const edge = up ? this.rollTop : this.rollLow, R = up ? this.radiusTop : this.radiusLow, gap = 0.016;
    const l = Math.min(Math.abs(s - edge), up ? 3.6 : 4);
    this.sample(edge, out);
    const phi = ((R - Math.sqrt(Math.max(0.0004, R * R - (gap * l) / Math.PI))) * 2 * Math.PI) / gap;
    const r = R - (gap * phi) / (2 * Math.PI), side = up ? -1 : 1, a = out.a + phi;
    // The roll sits behind the sheet at the top and in front of it at the bottom.
    out.y += side * (R * Math.sin(out.a) - r * Math.sin(a)); out.z += side * (R * Math.cos(out.a) - r * Math.cos(a));
    out.a = a;
    return out;
  }
  /** Room kept clear under the end of the sheet, in world units. */
  private foot = 0.25;
  /** Progress at which a panel's top edge sits just under the top of the view. */
  progressOf(i: number) { return clamp((this.stops[i] + this.viewTop - 0.25 - this.from) / (this.travel() - this.from)); }
  panelAt(): number {
    if (this.end > 0.45) return this.stops.length - 1;
    const s = this.offset; let k = 0;
    this.stops.forEach((v, i) => { if (s - v > this.viewTop * 0.4 && i < this.stops.length - 1) k = i; });
    return k;
  }
  setEntrance(v: number) { this.enter = v; }
  setPointer(x: number, y: number) { this.lightTo.set(x, y); }

  resize(width: number, height: number, dpr: number, footPx = 46) {
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    const aspect = width / height;
    this.camera.aspect = aspect;
    // Short, wide screens show less of the sheet so that its text stays readable.
    const visibleH = Math.max(height < 520 ? 2.35 : 3.5, (aspect < 0.8 ? 2.72 : 3.3) / aspect);
    const dist = visibleH / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
    this.camera.position.set(0, 0, dist);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);
    this.viewTop = visibleH / 2 + 0.3;
    this.from = this.viewTop - 0.15;
    this.foot = ((footPx + 22) / height) * visibleH;
    const px = (SHEET_W / visibleH) * height;
    this.updateCurve();
    const top = this.sample(this.from, { y: 0, z: 0, a: 0 });
    const corner = new Vector3(0, top.y, top.z).project(this.camera);
    this.sheetPixels = { left: (width - px) / 2, width: px, top: ((1 - corner.y) / 2) * height };
    /** Screen position of a point printed `share` sheet-widths below the top edge. */
    this.screenY = (share) => { const q = this.sample(this.from - share * SHEET_W, { y: 0, z: 0, a: 0 }); return ((1 - new Vector3(0, q.y + 0.0, q.z + 0.1).project(this.camera).y) / 2) * height; };
  }

  /** The fixed path the paper follows through space: over the top, past the hands, out at the bottom. */
  private updateCurve() {
    const ds = (S_MAX - S_MIN) / TABLE;
    const mid = Math.round(-S_MIN / ds);
    const angle = (s: number) => {
      const top = smooth((s - this.viewTop + 0.55) / 1.3) * 2.3;
      const low = -smooth((-s - this.viewTop + 0.75) / 1.6) * 0.95;
      return -0.05 + top + low + 0.07 * Math.sin(s * 1.5 + 0.4) + this.bend * Math.sin(s * 1.25 - 0.3);
    };
    const c = this.curve;
    c[mid * 3] = -0.3; c[mid * 3 + 1] = 0; c[mid * 3 + 2] = angle(0);
    for (let i = mid + 1; i <= TABLE; i++) {
      const a = angle(S_MIN + (i - 0.5) * ds);
      c[i * 3] = c[i * 3 - 3] + Math.cos(a) * ds; c[i * 3 + 1] = c[i * 3 - 2] - Math.sin(a) * ds; c[i * 3 + 2] = angle(S_MIN + i * ds);
    }
    for (let i = mid - 1; i >= 0; i--) {
      const a = angle(S_MIN + (i + 0.5) * ds);
      c[i * 3] = c[i * 3 + 3] - Math.cos(a) * ds; c[i * 3 + 1] = c[i * 3 + 4] + Math.sin(a) * ds; c[i * 3 + 2] = angle(S_MIN + i * ds);
    }
  }
  private sample(s: number, out: { y: number; z: number; a: number }) {
    const f = clamp((s - S_MIN) / (S_MAX - S_MIN)) * TABLE;
    const i = Math.min(TABLE - 1, Math.floor(f)); const t = f - i; const c = this.curve; const k = i * 3;
    out.y = c[k] + (c[k + 3] - c[k]) * t; out.z = c[k + 1] + (c[k + 4] - c[k + 1]) * t; out.a = c[k + 2] + (c[k + 5] - c[k + 2]) * t;
    return out;
  }

  private updateSheet() {
    const pt = { y: 0, z: 0, a: 0 };
    for (const strip of this.strips) {
      // Arc position of the strip relative to the grip. Printed downwards, pulled upwards.
      const head = this.offset - strip.start; const tail = head - strip.length;
      strip.mesh.visible = head > S_MIN + 0.05 && tail < Math.min(S_MAX - 0.05, this.rollTop + 3.6);
      if (!strip.mesh.visible) continue;
      const pos = strip.geo.attributes['position'] as BufferAttribute; const nor = strip.geo.attributes['normal'] as BufferAttribute;
      const P = pos.array as Float32Array; const N = nor.array as Float32Array;
      for (let r = 0; r <= strip.rows; r++) {
        const s = head - (r / strip.rows) * strip.length;
        this.wind(s, pt);
        const rolled = s > this.rollTop || s < this.rollLow;
        const ny = Math.sin(pt.a), nz = Math.cos(pt.a);
        const bow = rolled ? 0.012 : Math.min(0.13 * Math.exp(-s * s * 0.5) + 0.03, 0.012 + 0.25 * Math.min(this.rollTop - s, s - this.rollLow));
        for (let c = 0; c <= COLS; c++) {
          const x = (c / COLS - 0.5) * 2; const i = (r * (COLS + 1) + c) * 3;
          const lift = bow * (1 - x * x);
          P[i] = (x * SHEET_W) / 2; P[i + 1] = pt.y + ny * lift; P[i + 2] = pt.z + nz * lift;
          const nx = (2 * bow * x * 2) / SHEET_W; const len = Math.hypot(1, nx);
          N[i] = nx / len; N[i + 1] = ny / len; N[i + 2] = nz / len;
        }
      }
      pos.needsUpdate = true; nor.needsUpdate = true;
    }
  }

  private updateHands() {
    const pt = { y: 0, z: 0, a: 0 };
    for (const h of this.hands) {
      const cycle = this.still ? GRIP / 2 : (((this.offset / STROKE + 0.33) % 1) + 1) % 1;
      const reach = (GRIP * STROKE) / 2;
      let s: number, open = 0;
      if (cycle < GRIP) s = -reach + cycle * STROKE; // moves exactly with the paper
      else { const t = (cycle - GRIP) / (1 - GRIP); s = reach - 2 * reach * smooth(t); open = Math.sin(t * Math.PI); }
      const grip = open * this.activity;
      // Both hands pull together, and come to rest level with each other.
      s *= this.activity;
      this.sample(s - 0.12, pt);
      const away = 1 - this.enter;
      const far = away * away;
      h.root.position.set(h.side * (SHEET_W / 2 - 0.05 + grip * 0.05 + far * 2.6), pt.y - far * 1.5, pt.z - 0.2);
      // Fingers point inwards and up; the palm faces the reader.
      const roll = 0.5 + s * 0.12 + far * 0.4;
      tmpM.makeBasis(
        tmpV.set(0, 0, -1),
        tmpV2.set(h.side, 0, 0),
        tmpV3.set(0, -1, 0),
      );
      if (h.side < 0) tmpM.makeBasis(tmpV.set(0, 0, 1), tmpV2.set(-1, 0, 0), tmpV3.set(0, -1, 0));
      h.root.quaternion.setFromRotationMatrix(tmpM);
      tmpQ.setFromEuler(tmpE.set(-pt.a * 0.8 - 0.12, h.side * -0.16, -h.side * roll, 'ZYX'));
      h.root.quaternion.premultiply(tmpQ);
      this.poseHand(h, grip);
      h.root.updateWorldMatrix(true, true);
      const k = h.side > 0 ? 2 : 0;
      h.bones['thumb-phalanx-proximal'].getWorldPosition(this.uniforms.uThumb.value[k]).applyMatrix4(this.camera.matrixWorldInverse);
      h.bones['thumb-tip'].getWorldPosition(this.uniforms.uThumb.value[k + 1]).applyMatrix4(this.camera.matrixWorldInverse);
      this.uniforms.uPress.value.setComponent(k / 2, 1 - grip * 0.7);
    }
  }

  /** Advances and draws one frame. Returns true while something is still moving. */
  frame(dt: number): boolean {
    const k = this.still ? 1 : 1 - Math.exp(-dt * 9);
    const before = this.offset;
    this.end += (this.endTo - this.end) * k;
    if (Math.abs(this.endTo - this.end) < 0.0005) this.end = this.endTo;
    // While the resume is rolled up, the contact strip is drawn up to the middle of the view.
    const goal = this.target + (this.tail + (this.length - this.tail) / 2 + 0.2 - this.target) * smooth(this.endTo);
    this.offset += (goal - this.offset) * k;
    const v = (this.offset - before) / Math.max(dt, 0.001);
    this.velocity += (v - this.velocity) * (1 - Math.exp(-dt * 7));
    this.activity += (clamp(Math.abs(this.velocity) * 3) - this.activity) * (1 - Math.exp(-dt * 6));
    this.bend = this.still ? 0 : clamp(this.velocity * 0.035, -0.12, 0.12);
    this.light.lerp(this.lightTo, 1 - Math.exp(-dt * 5));
    this.uniforms.uLight.value.copy(this.light);
    this.uniforms.uShow.value = this.enter;
    this.uniforms.uScroll.value = this.offset;
    if (!this.still) { this.stage.rotation.y = this.light.x * 0.035; this.stage.rotation.x = -this.light.y * 0.02; }
    this.updateCurve(); this.updateRolls(); this.updateSheet(); this.updateHands();
    this.renderer.render(this.scene, this.camera);
    return Math.abs(goal - this.offset) > 0.0006 || this.end !== this.endTo || Math.abs(this.velocity) > 0.002 || this.activity > 0.01
      || this.light.distanceTo(this.lightTo) > 0.002;
  }

  /** Screen position of a point printed on the sheet: x from 0 to 1 across, `along` in sheet-widths from the top. */
  place(x: number, along: number, width: number, height: number): { x: number; y: number; open: boolean } {
    const s = this.offset - along * SHEET_W;
    const q = this.sample(s, { y: 0, z: 0, a: 0 });
    const v = new Vector3((x - 0.5) * SHEET_W, q.y, q.z + 0.08).applyMatrix4(this.stage.matrixWorld).project(this.camera);
    return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height, open: s < this.rollTop && s > this.rollLow };
  }
  /** Where a panel starts, in sheet-widths from the top. */
  startOf(panel: number) { return this.stops[panel] / SHEET_W; }

  /** World units of paper per CSS pixel, for dragging the sheet. */
  pullPerPixel() { return SHEET_W / this.sheetPixels.width; }
  scrollable() { return this.travel() - this.from; }

  dispose() {
    this.scene.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); const mat = m.material as ShaderMaterial; (mat.uniforms?.['uMap']?.value as CanvasTexture | undefined)?.dispose(); mat.dispose(); } });
    this.renderer.dispose();
  }
}

const tmpQ = new Quaternion(), tmpQ2 = new Quaternion(), tmpQ3 = new Quaternion(), tmpE = new Euler();
const tmpV = new Vector3(), tmpV2 = new Vector3(), tmpV3 = new Vector3(), tmpM = new Matrix4();
