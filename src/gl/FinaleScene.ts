import {
  DirectionalLight,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  NoToneMapping,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { clamp, damp, lerp, motion, smooth } from '@/motion/store';
import { buildWord, CAP, cutWord, inside, type Word } from './letters';
import { Pace } from './pace';
import { porcelain, studio } from './porcelain';
import { Water } from './water';

const FOV = 22;
const TAN = Math.tan((FOV * Math.PI) / 360);

/** Part de la lettre qui reste sous l'eau au repos */
const SINK = 6;
const DROPLETS = 110;

type Buoy = { mesh: Mesh; y: number; vy: number; tilt: number; spin: number; wet: number; x: number; half: number };

/**
 * La fin de page : une mer d'émail cobalt, d'où ALEX sort lettre après lettre. Le bleu s'écoule et découvre
 * la porcelaine ; les lettres flottent, se reflètent et font des vagues. La souris trouble l'eau ;
 * un clic sur une lettre l'enfonce, et elle remonte trempée.
 */
export class FinaleScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 8, 6000);
  private pivot = new Group();
  private lamp = new DirectionalLight(0xffffff, 0.8);
  private glaze!: ReturnType<typeof porcelain>;
  private word!: Word;
  /** Le mot déjà taillé pour cet écran, en attente de `resize` */
  private ready: { ratio: number; word: Word } | null = null;
  private view = { w: 1, h: 1 };
  /** Distance d'où le mot occupe la place voulue */
  private far = 600;
  private progress = 0;
  private gone = false;
  private asleep = false;
  private pace = new Pace();
  private dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  private buoys: Buoy[] = [];
  private water: Water | null = null;
  private drops!: InstancedMesh;
  private bits = Array.from({ length: DROPLETS }, () => ({ p: new Vector3(), v: new Vector3(), s: 0, live: false }));
  private next = 0;
  private m = new Matrix4();
  private ray = new Vector3();
  private last = new Vector2(NaN, NaN);
  private p = 0;
  onDrop: ((force: number, pan: number) => void) | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    private host: HTMLElement,
  ) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    // Pas de tone mapping : il délave le cobalt. L'éclairage est réglé pour ne pas brûler le blanc.
    this.renderer.toneMapping = NoToneMapping;
    // En production, ne pas interroger la carte graphique après chaque compilation : elle ferait attendre la page
    this.renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production';
  }

  /** Éclaire le studio et prépare l'émail. À attendre avant `resize`. */
  async light() {
    this.glaze = porcelain(await studio(this.renderer));
    const blue = new MeshStandardMaterial({
      color: 0x1420ff,
      roughness: 0.12,
      metalness: 0,
      envMap: this.glaze.material.envMap,
      envMapIntensity: 1.1,
    });
    this.drops = new InstancedMesh(new SphereGeometry(1, 14, 10), blue, DROPLETS);
    this.drops.frustumCulled = false;
    this.scene.add(this.pivot, this.lamp, this.lamp.target, this.drops);
  }

  /** Le mot est taillé pour l'écran : toute la largeur utile, et près de la moitié de la hauteur */
  private frame() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    const gutter = clamp(w * 0.044, 20, 72);
    const measure = Math.min(w - gutter * 2, 1760 - gutter * 2);
    return { w, h, measure, ratio: clamp(measure / (h * 0.5), 0.86, 4.3) };
  }

  /** Taille les lettres d'avance ; `pause` passe entre deux, pour ne pas figer la page. Facultatif avant `resize`. */
  async cut(pause: () => Promise<void>) {
    const { ratio } = this.frame();
    const work = cutWord(ratio);
    let step = work.next();
    while (!step.done) {
      await pause();
      step = work.next();
    }
    this.ready = { ratio, word: step.value };
  }

  resize() {
    const { w, h, measure, ratio } = this.frame();
    if (!w || !h) return;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.view = { w, h };

    const ppu = measure / ratio / CAP;
    this.word = this.ready?.ratio === ratio ? this.ready.word : buildWord(ratio);
    this.ready = null;
    this.build();

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.far = this.word.front + h / ppu / 2 / TAN;
    this.lamp.position.set(-Math.max(this.word.width * 0.75, (h * 0.85) / ppu) * 0.22, CAP * 1.75, 300);
    this.lamp.target.position.set(0, 40, 0);
  }

  private build() {
    this.buoys.forEach((b) => {
      b.mesh.geometry.dispose();
      b.mesh.removeFromParent();
    });
    this.buoys = this.word.letters.map((geo, i) => {
      const mesh = new Mesh(geo, this.glaze.material);
      this.pivot.add(mesh);
      const xs = this.word.sections[i].rings[0].map((q) => q[0]);
      const x0 = Math.min(...xs);
      const x1 = Math.max(...xs);
      return { mesh, y: -132, vy: 0, tilt: 0, spin: 0, wet: 140, x: (x0 + x1) / 2, half: (x1 - x0) / 2 };
    });
    this.water?.dispose();
    const px = this.renderer.getPixelRatio();
    const size = new Vector2(this.view.w, this.view.h).multiplyScalar(px * 0.42).round();
    this.water = new Water(new Vector2(this.word.width * 0.95, 150), size);
    this.water.mesh.material.uniforms.uFar.value = 1900;
    // Après les lettres : l'eau cachée derrière elles n'est pas calculée
    this.water.mesh.renderOrder = 1;
    this.scene.add(this.water.mesh);
  }

  /** Prépare tous les matériaux avant la première image : sans cela la page se fige quand la scène apparaît */
  async warm() {
    if (!this.water) return;
    this.drops.instanceMatrix.array.fill(0);
    this.drops.instanceMatrix.needsUpdate = true;
    // Le reflet est dessiné dans une texture : les mêmes matériaux y ont une seconde version
    this.renderer.setRenderTarget(this.water.mirror);
    const mirrored = this.renderer.compileAsync(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    await mirrored;
    await this.renderer.compileAsync(this.scene, this.camera);
    if (this.gone) return;
    this.renderer.render(this.scene, this.camera);
    this.renderer.clear();
  }

  /** Rend la mémoire de l'image ; `watch` la reprend à la prochaine */
  rest() {
    if (this.asleep) return;
    this.asleep = true;
    this.renderer.setSize(1, 1, false);
  }

  setProgress(p: number) {
    this.progress = p;
  }

  /**
   * Une machine lente reçoit moins de pixels plutôt que des saccades. À appeler avant de dessiner, jamais après :
   * changer la taille de la toile l'efface.
   */
  private watch() {
    this.dpr = this.pace.check(this.dpr);
    if (!this.asleep && this.renderer.getPixelRatio() === this.dpr) return;
    this.asleep = false;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.view.w, this.view.h, false);
  }

  /** Un point de l'écran, sur le plan `y = 0` (l'eau) ou sur la face avant des lettres */
  private cast(px: number, py: number, onWater: boolean) {
    const r = this.host.getBoundingClientRect();
    const { ray, camera } = this;
    ray.set(((px - r.left) / r.width) * 2 - 1, 1 - ((py - r.top) / r.height) * 2, 0.5).unproject(camera);
    ray.sub(camera.position).normalize();
    const t = onWater ? -camera.position.y / ray.y : (this.word.front - camera.position.z) / ray.z;
    if (t <= 0 || t > 2400) return null;
    return ray.multiplyScalar(t).add(camera.position);
  }

  /** La lettre sous la souris, ou -1 */
  over(px: number, py: number) {
    if (this.p < 0.9) return -1;
    const at = this.cast(px, py, false);
    if (!at || at.y < 0) return -1;
    return this.buoys.findIndex((b, i) => inside(this.word.sections[i].rings, at.x, at.y - b.y));
  }

  strike(px: number, py: number) {
    const i = this.over(px, py);
    if (i >= 0) {
      const b = this.buoys[i];
      const at = this.cast(px, py, false)!;
      b.vy -= 330;
      b.spin += ((at.x - b.x) / b.half) * 1.5;
      this.buoys.forEach((o, k) => k !== i && (o.vy -= 46 / Math.abs(k - i)));
      this.splash(b.x, this.word.front + 4, b.half, 34);
      this.onDrop?.(1.2, this.pan(b.x));
      return true;
    }
    const at = this.cast(px, py, true);
    if (!at) return false;
    this.water?.drop(at.x, at.z, 9, 5.5);
    this.splash(at.x, at.z, 3, 9);
    this.onDrop?.(0.7, this.pan(at.x));
    return true;
  }

  private pan(x: number) {
    return clamp((x / this.word.width) * 1.4, -0.8, 0.8);
  }

  /** Une gerbe de gouttes, sur une largeur donnée */
  private splash(x: number, z: number, half: number, count: number) {
    this.water?.drop(x - half * 0.5, z, 12, -5);
    this.water?.drop(x + half * 0.5, z, 12, -5);
    for (let k = 0; k < count; k++) {
      const b = this.bits[this.next++ % DROPLETS];
      const a = Math.random() * Math.PI * 2;
      const out = 20 + Math.random() * 60;
      b.p.set(x + (Math.random() * 2 - 1) * half, 1, z + (Math.random() - 0.3) * 10);
      b.v.set(Math.cos(a) * out, 70 + Math.random() * 120, Math.sin(a) * out * 0.8 + 16);
      b.s = 0.5 + Math.random() ** 2 * 2.3;
      b.live = true;
    }
  }

  private stepDrops(dt: number) {
    this.bits.forEach((b, i) => {
      if (b.live) {
        b.v.y -= 260 * dt;
        b.p.addScaledVector(b.v, dt);
        if (b.p.y < 0 && b.v.y < 0) {
          b.live = false;
          this.water?.drop(b.p.x, b.p.z, 3.5 + b.s, -0.7 * b.s);
        }
      }
      const s = b.live ? b.s : 0;
      // Une goutte s'étire dans le sens de sa chute
      const long = 1 + Math.min(Math.abs(b.v.y) / 260, 0.7);
      this.m.makeScale(s, s * long, s).setPosition(b.p);
      this.drops.setMatrixAt(i, this.m);
    });
    this.drops.instanceMatrix.needsUpdate = true;
  }

  render() {
    const { water } = this;
    if (!water) return;
    this.watch();
    const { uniforms } = this.glaze;
    const { mouse, time } = motion;
    const dt = Math.min(motion.dt, 1 / 24);
    this.p = damp(this.p, this.progress, 0.09, dt);
    const p = this.p;

    this.buoys.forEach((b, i) => {
      const up = smooth(0.16 + i * 0.1, 0.62 + i * 0.12, p);
      const goal = lerp(-132, -SINK, up) + Math.sin(time * 0.75 + i * 1.7) * 1.3 * up;
      b.vy += ((goal - b.y) * 34 - b.vy * 4.4) * dt;
      b.y += b.vy * dt;
      b.spin += (-b.tilt * 46 - b.spin * 3.2) * dt;
      b.tilt += b.spin * dt;
      b.mesh.position.y = b.y;
      b.mesh.rotation.z = (b.tilt + Math.sin(time * 0.6 + i * 2.3) * 0.012 * up) * 0.12;
      b.mesh.rotation.x = Math.sin(time * 0.5 + i * 1.1) * 0.018 * up;
      // L'émail reste accroché, puis s'écoule jusqu'à l'eau
      const line = -b.y + 5;
      b.wet = b.wet < line ? line : line + (b.wet - line) * Math.exp(-dt * 1.25);
      uniforms.uWet.value[i] = b.wet;
      // Une lettre qui bouge pousse l'eau autour d'elle
      const crossing = b.y > -112;
      if (crossing && Math.abs(b.vy) > 4) {
        const f = clamp(b.vy / 60, -1.4, 1.4);
        const x = b.x + (Math.random() * 2 - 1) * b.half;
        water.drop(x, this.word.front + 5, 8, f * 0.75);
        water.drop(b.x + (Math.random() * 2 - 1) * b.half, -this.word.sections[i].depth - 6, 8, f * 0.5);
        if (b.vy > 70 && Math.random() < 0.3) this.splash(x, this.word.front + 4, 6, 2);
      }
    });
    uniforms.uTime.value = time;

    if (mouse.active && this.host.contains(mouse.target as Node)) {
      const at = this.cast(mouse.x, mouse.y, true);
      if (at) {
        const d = Math.hypot(at.x - this.last.x, at.z - this.last.y);
        if (d > 3 && d < 400) water.drop(at.x, at.z, 7, -Math.min(d * 0.05, 1.1));
        if (Number.isNaN(d) || d > 3) this.last.set(at.x, at.z);
      }
    }
    if (Math.random() < dt * 1.1)
      water.drop((Math.random() * 2 - 1) * this.word.width * 0.8, 20 + Math.random() * 90, 5, -1.6);
    this.stepDrops(dt);

    // La caméra part au ras de l'eau, puis prend de la hauteur
    const tx = mouse.active ? (mouse.x / this.view.w) * 2 - 1 : 0;
    const swing = damp(this.pivot.userData.swing ?? 0, tx, 0.04, dt);
    this.pivot.userData.swing = swing;
    const rise = smooth(0.1, 1, p);
    const z = this.far * lerp(0.86, 1.02, rise);
    this.camera.position.set(Math.sin(swing * 0.16) * z, lerp(26, 118, rise), Math.cos(swing * 0.16) * z);
    this.camera.lookAt(0, lerp(40, 27, rise), 0);

    water.step(this.renderer, time);
    const eye = water.reflected(this.camera);
    water.mesh.visible = false;
    uniforms.uCut.value = -1.5;
    this.renderer.setRenderTarget(water.mirror);
    this.renderer.clear();
    this.renderer.render(this.scene, eye);
    this.renderer.setRenderTarget(null);
    water.mesh.visible = true;
    uniforms.uCut.value = -1e6;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.gone = true;
    this.water?.dispose();
    this.buoys.forEach((b) => b.mesh.geometry.dispose());
    this.drops.geometry.dispose();
    (this.drops.material as MeshStandardMaterial).dispose();
    this.drops.dispose();
    this.glaze.material.envMap?.dispose();
    this.glaze.material.dispose();
    this.renderer.dispose();
  }
}
