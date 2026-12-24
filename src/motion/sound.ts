import { clamp } from './store';

/** Gamme pentatonique (rapports à la fondamentale) : quel que soit le chemin de la souris, le mur sonne juste */
const SCALE = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];

/**
 * Les sons de porcelaine, fabriqués à la volée (aucun fichier) : un bol qui tinte, des gouttes,
 * une note par carreau. `ctx` peut être un contexte hors ligne.
 */
class Kiln {
  readonly out: GainNode;
  private wet: ConvolverNode;
  private noise: AudioBuffer;

  constructor(private ctx: BaseAudioContext) {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    limiter.connect(ctx.destination);
    this.out = ctx.createGain();
    this.out.gain.value = 3.2;
    this.out.connect(limiter);

    const rate = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, rate * 0.5, rate);
    const n = this.noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;

    // La pièce : une courte réverbération, de l'atelier plutôt que de la cathédrale
    const room = ctx.createBuffer(2, rate * 0.9, rate);
    for (let c = 0; c < 2; c++) {
      const d = room.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.4);
    }
    this.wet = ctx.createConvolver();
    this.wet.buffer = room;
    const send = ctx.createGain();
    send.gain.value = 0.22;
    this.wet.connect(send).connect(this.out);
  }

  private ping(at: number, freq: number, gain: number, decay: number, pan: number) {
    const { ctx } = this;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const side = ctx.createStereoPanner();
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(gain, at + 0.0015);
    env.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    side.pan.value = clamp(pan, -1, 1);
    osc.connect(env).connect(side);
    side.connect(this.out);
    side.connect(this.wet);
    osc.start(at);
    osc.stop(at + decay + 0.02);
  }

  private hiss(at: number, freq: number, gain: number, decay: number, pan: number) {
    const { ctx } = this;
    const src = ctx.createBufferSource();
    const band = ctx.createBiquadFilter();
    const env = ctx.createGain();
    const side = ctx.createStereoPanner();
    src.buffer = this.noise;
    band.type = 'bandpass';
    band.frequency.value = freq;
    band.Q.value = 0.8;
    env.gain.setValueAtTime(gain, at);
    env.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    side.pan.value = clamp(pan, -1, 1);
    src.connect(band).connect(env).connect(side);
    side.connect(this.out);
    side.connect(this.wet);
    src.start(at, Math.random() * 0.2);
    src.stop(at + decay + 0.02);
  }

  /** Le son s'allume : un bol tinte */
  chime(pan = 0) {
    const t = this.ctx.currentTime + 0.005;
    const f = 740 * SCALE[Math.floor(Math.random() * SCALE.length)];
    this.hiss(t, 5200, 0.12, 0.02, pan);
    [
      [1, 0.2, 1.5],
      [2.71, 0.1, 0.9],
      [5.15, 0.05, 0.45],
      [8.4, 0.025, 0.2],
    ].forEach(([k, g, d]) => this.ping(t, f * k, g, d, pan));
  }

  /** Une goutte : une bulle qui se referme monte dans l'aigu, avec un peu d'éclaboussure */
  drop(force = 1, pan = 0) {
    const { ctx } = this;
    const t = ctx.currentTime + 0.005;
    const count = force > 1 ? 5 : 2;
    for (let i = 0; i < count; i++) {
      const at = t + i * 0.055 + Math.random() * 0.03;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const side = ctx.createStereoPanner();
      const f = 260 + Math.random() * 420;
      osc.frequency.setValueAtTime(f, at);
      osc.frequency.exponentialRampToValueAtTime(f * 2.6, at + 0.11);
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(0.16 * force, at + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      side.pan.value = clamp(pan + (Math.random() - 0.5) * 0.5, -1, 1);
      osc.connect(env).connect(side);
      side.connect(this.out);
      side.connect(this.wet);
      osc.start(at);
      osc.stop(at + 0.2);
    }
    this.hiss(t, 1400, 0.22 * force, 0.22, pan);
  }

  /** Un carreau : la colonne donne la note, la rangée l'octave */
  note(col: number, row: number, pan = 0) {
    const t = this.ctx.currentTime + 0.002;
    const f = 440 * SCALE[col % 5] * Math.pow(2, Math.floor(col / 5) * 0.999) * (row % 2 ? 1 : 0.5);
    this.hiss(t, 6200, 0.05, 0.012, pan);
    this.ping(t, f, 0.13, 0.5, pan);
    this.ping(t, f * 2.76, 0.05, 0.22, pan);
    this.ping(t, f * 5.4, 0.018, 0.09, pan);
  }
}

let ctx: AudioContext | null = null;
let kiln: Kiln | null = null;
let on = false;

/** Muet tant que le visiteur n'a pas activé le son */
export const sound = {
  drop: (force: number, pan: number) => void (on && kiln?.drop(force, pan)),
  note: (col: number, row: number, pan: number) => void (on && kiln?.note(col, row, pan)),
};

/** Boutons [data-sound] : coupé par défaut, le contexte audio n'est créé qu'au premier clic. */
export function initSound(): () => void {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-sound]'));
  const paint = () =>
    buttons.forEach((b) => {
      b.setAttribute('aria-pressed', String(on));
      const label = b.querySelector<HTMLElement>('.elastic');
      const text = (on ? b.dataset.labelOn : b.dataset.labelOff) ?? '';
      if (label) {
        label.textContent = text;
        label.dataset.text = text;
      }
    });
  const toggle = () => {
    on = !on;
    if (on) {
      ctx ??= new AudioContext();
      kiln ??= new Kiln(ctx);
      void ctx.resume().then(() => kiln?.chime());
    }
    paint();
  };
  const onHide = () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (on) void ctx.resume();
  };
  buttons.forEach((b) => b.addEventListener('click', toggle));
  document.addEventListener('visibilitychange', onHide);
  return () => {
    buttons.forEach((b) => b.removeEventListener('click', toggle));
    document.removeEventListener('visibilitychange', onHide);
    on = false;
    void ctx?.close();
    ctx = null;
    kiln = null;
  };
}
