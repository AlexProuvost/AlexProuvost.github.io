import { COUNT, EDGES, RANGES } from '@/content/alex';

/**
 * Par carreau : centre, quart de tour, retournement, hauteur, pente x et y, sens du motif au recto et au verso
 * (plus 2 s'il porte un morceau de lettre), trait (négatif : carreau uni).
 */
export const STRIDE = 10;

/** Un carreau penche, se soulève et se retourne comme ceux du mur d'outils (motion/tiles.ts), mêmes règles qu'en CSS */
const VERT = `#version 300 es
layout(location = 0) in vec4 aPlace;
layout(location = 1) in vec3 aWater;
layout(location = 2) in vec3 aMotif;
uniform vec2 uRes, uHeart;
uniform float uSize, uZoom, uDepth;
out vec2 vTile;
out vec2 vWall;
flat out vec4 vLook;
flat out float vLift;

vec3 rotX(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
vec3 rotY(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s); }

void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) - .5;
  float c = cos(aPlace.z), s = sin(aPlace.z);
  vec3 v = vec3(mat2(c, s, -s, c) * q * uSize, 0.);
  vec3 n = vec3(0., 0., 1.);
  float tiltX = clamp(-aWater.z * .52, -.66, .66);
  float tiltY = clamp(aWater.y * .52, -.66, .66);
  v = rotX(rotY(rotX(v, aPlace.w), tiltY), tiltX);
  n = rotX(rotY(rotX(n, aPlace.w), tiltY), tiltX);
  v.z += aWater.x * uSize * .42;

  vec3 at = vec3(aPlace.xy, aWater.x * uSize * .42);
  bool front = dot(n, vec3(uRes * .5, uDepth) - at) > 0.;
  vec2 p = uHeart + (aPlace.xy + v.xy - uHeart) * uZoom;
  float w = 1. - v.z / uDepth;
  vec2 ndc = p / uRes * 2. - 1.;
  gl_Position = vec4(ndc.x, -ndc.y, -v.z / 3000. * w, w);

  // Ce qui est peint sur le carreau le suit ; le verso est peint à l'envers, pour se lire une fois retourné
  vTile = front ? q : vec2(q.x, -q.y);
  vWall = aPlace.xy + vTile * uSize;
  if (!front) n = -n;
  float light = dot(n, normalize(vec3(-.5, -.62, 1.))) - .7822;
  vLook = vec4(front ? 1. : 0., front ? aMotif.x : aMotif.y, light, aMotif.z);
  vLift = aWater.x;
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vTile;
in vec2 vWall;
flat in vec4 vLook;
flat in float vLift;
out vec4 color;
uniform vec4 uEdge[${EDGES}];
uniform float uInv[${EDGES}];
uniform vec4 uBox[${COUNT}];
const int RANGE[${RANGES.length}] = int[](${RANGES.join(', ')});
uniform float uSize, uFlood;
uniform vec3 uInk, uPaper;

float box(vec2 p, vec4 r) { return length(max(max(r.xy - p, p - r.zw), 0.)); }

/** Distance exacte aux quatre lettres : négative dedans */
float letters(vec2 p) {
  float near = 1e9, side = 1.;
  for (int l = 0; l < ${COUNT}; l++) {
    float away = box(p, uBox[l]);
    if (away * away > near) continue;
    for (int i = RANGE[l]; i < RANGE[l + 1]; i++) {
      vec4 e = uEdge[i];
      vec2 w = p - e.xy;
      vec2 v = w - e.zw * clamp(dot(w, e.zw) * uInv[i], 0., 1.);
      near = min(near, dot(v, v));
      bool a = w.y >= 0., b = w.y < e.w, c = e.z * w.y > e.w * w.x;
      if ((a && b && c) || (!a && !b && !c)) side = -side;
    }
  }
  return sqrt(near) * side;
}

/** Loin du mot, la distance à ses boîtes suffit : cinq fois moins de calcul */
float around(vec2 p) {
  float near = 1e9;
  for (int l = 0; l < ${COUNT}; l++) near = min(near, box(p, uBox[l]));
  return near;
}

void main() {
  vec2 unit = vec2(length(dFdx(vWall)), length(dFdy(vWall)));
  float px = max(unit.x, unit.y);
  float d = vLook.y > 1.5 ? letters(vWall) : around(vWall);
  float letter = clamp(.5 - d / px, 0., 1.);
  float lift = clamp(vLift, 0., 1.);

  // Dehors, des lignes ; dedans, les mêmes, si épaisses qu'elles se touchent. L'eau qui passe les ouvre un peu
  float far = clamp(d / (uSize * 3.2), 0., 1.);
  float bloom = abs(vLook.w);
  // Un carreau uni (négatif) laisse sa place à un texte
  float outside = vLook.w < 0. ? 0. : (mix(.4, .27, far) + .3 * lift) * bloom;
  outside = mix(outside, 1.1, uFlood);
  float inside = mix((1. - .68 * lift) * bloom, 1.1, uFlood);

  // Le carreau : des quarts de cercle autour de deux coins opposés
  vec2 t = (vTile + .5) * 100.;
  if (mod(vLook.y, 2.) > .5) t.x = 100. - t.x;
  float r = min(length(t), length(t - 100.));
  float ring = abs(mod(r, 20.) - 10.);
  bool core = r > 20. && r < 80.;
  vec2 weight = vec2(outside, inside);
  vec2 wide = core ? weight * 10.6 : max(weight - .45, 0.) * 19.4;
  float fine = 100. * px / uSize;
  vec2 line = clamp((wide - ring) / fine + .5, 0., 1.) * clamp(wide / fine * 2., 0., 1.);
  // Un filet net sépare les lettres des lignes
  line.x *= max(clamp((d - uSize * .085 * (1. - uFlood)) / px + .5, 0., 1.), step(.98, uFlood));
  float ink = mix(line.x, line.y, letter);
  vec3 c = vLook.x > .5 ? mix(uPaper, uInk, ink) : mix(uInk, uPaper, ink);

  // L'émail : une lampe en haut à gauche, un joint discret, un biseau qui prend la lumière quand le carreau bouge
  float slant = 1. + (vTile.x + vTile.y) * (vLook.z > 0. ? -.7 : .7);
  c = vLook.z > 0. ? mix(c, vec3(1.), min(vLook.z * slant * 1.15, .8)) : mix(c, vec3(.05, .07, .3), min(-vLook.z * slant * .62, .5));
  vec2 side = (.5 - abs(vTile)) * uSize / px;
  float edge = 1. - smoothstep(.4, 1.6, min(side.x, side.y));
  bool high = side.x < side.y ? vTile.x < 0. : vTile.y < 0.;
  float stir = clamp(abs(vLook.z) * 5. + lift, 0., 1.);
  vec3 joint = high ? vec3(1.) : vec3(.05, .07, .3);
  c = mix(c, joint, edge * (high ? .5 * stir : .1 + .22 * stir) * (1. - uFlood));
  color = vec4(mix(c, uInk, smoothstep(.55, 1., uFlood)), 1.);
}`;

export type WallView = { x: number; y: number; zoom: number; flood: number };

/** Le mur de l'ouverture : tous les carreaux en un seul appel, le mot ALEX peint dessus. Sans bibliothèque. */
export class Wall {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private buffer: WebGLBuffer;
  private at: Record<string, WebGLUniformLocation | null> = {};

  constructor(private canvas: HTMLCanvasElement) {
    // Sur un écran dense, les lignes sont déjà lisses (FRAG) : s'en passer divise la mémoire par quatre
    const antialias = (window.devicePixelRatio || 1) < 2;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 indisponible');
    this.gl = gl;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, FRAG],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getAttachedShaders(program)!.map((s) => gl.getShaderInfoLog(s));
      throw new Error(`Mur de l'ouverture : ${log.join(' ')}`);
    }
    this.program = program;
    gl.useProgram(program);
    for (const n of ['Res', 'Heart', 'Size', 'Zoom', 'Depth', 'Flood', 'Edge', 'Inv', 'Box', 'Ink', 'Paper'])
      this.at[n] = gl.getUniformLocation(program, `u${n}`);
    gl.uniform3f(this.at.Ink, 46 / 255, 59 / 255, 1);
    gl.uniform3f(this.at.Paper, 243 / 255, 245 / 255, 251 / 255);

    this.vao = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    [
      [4, 0],
      [3, 4],
      [3, 7],
    ].forEach(([count, from], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, count, gl.FLOAT, false, STRIDE * 4, from * 4);
      gl.vertexAttribDivisor(i, 1);
    });
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
  }

  /** Le mot : fixe tant que la taille ne change pas */
  paint(edges: Float32Array) {
    const { gl, at } = this;
    const inv = new Float32Array(EDGES);
    const boxes = new Float32Array(COUNT * 4);
    for (let l = 0; l < COUNT; l++) {
      const b = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = RANGES[l]; i < RANGES[l + 1]; i++) {
        const [x, y, dx, dy] = edges.subarray(i * 4, i * 4 + 4);
        inv[i] = 1 / Math.max(1e-6, dx * dx + dy * dy);
        b[0] = Math.min(b[0], x);
        b[1] = Math.min(b[1], y);
        b[2] = Math.max(b[2], x);
        b[3] = Math.max(b[3], y);
      }
      boxes.set(b, l * 4);
    }
    gl.uniform4fv(at.Edge, edges);
    gl.uniform1fv(at.Inv, inv);
    gl.uniform4fv(at.Box, boxes);
  }

  resize(w: number, h: number, dpr: number, size: number) {
    const { gl, at } = this;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform2f(at.Res, w, h);
    gl.uniform1f(at.Size, size);
    gl.uniform1f(at.Depth, Math.max(900, size * 9));
  }

  /** Rend la mémoire de l'image ; `resize` la reprend */
  rest() {
    this.canvas.width = this.canvas.height = 1;
  }

  render(tiles: Float32Array, view: WallView, ground: [number, number, number]) {
    const { gl, at } = this;
    gl.clearColor(...ground, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(at.Heart, view.x, view.y);
    gl.uniform1f(at.Zoom, view.zoom);
    gl.uniform1f(at.Flood, view.flood);
    gl.bufferData(gl.ARRAY_BUFFER, tiles, gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, tiles.length / STRIDE);
  }

  dispose() {
    this.gl.deleteBuffer(this.buffer);
    this.gl.deleteVertexArray(this.vao);
    this.gl.deleteProgram(this.program);
  }
}
