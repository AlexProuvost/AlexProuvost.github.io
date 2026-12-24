import {
  GLSL3,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  Mesh,
  NoBlending,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  RGFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';

/** Gouttes traitées par image */
const DROPS = 8;

/**
 * Une nappe d'émail liquide, à y = 0.
 * Les ondes sont simulées sur la carte graphique (équation des vagues) dans un rectangle autour du mot ;
 * au-delà, une houle calculée. La nappe reflète la scène, vue depuis une caméra placée sous l'eau.
 */
export class Water {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly mirror: WebGLRenderTarget;
  private a: WebGLRenderTarget;
  private b: WebGLRenderTarget;
  private scene = new Scene();
  private flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private sim: ShaderMaterial;
  private quad: Mesh;
  private eye = new PerspectiveCamera();
  private queue: Vector4[] = [];
  private look = new Vector3();
  private bias = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  /** `ext` : demi-dimensions du rectangle simulé ; `size` : taille du reflet en pixels */
  constructor(
    private ext: Vector2,
    size: Vector2,
  ) {
    const w = 320;
    const h = Math.max(64, Math.round((w * ext.y) / ext.x));
    const make = () =>
      new WebGLRenderTarget(w, h, {
        type: HalfFloatType,
        format: RGFormat,
        minFilter: LinearFilter,
        magFilter: LinearFilter,
        depthBuffer: false,
      });
    this.a = make();
    this.b = make();
    this.mirror = new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType, samples: 2 });

    this.sim = new ShaderMaterial({
      glslVersion: GLSL3,
      blending: NoBlending,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uPrev: { value: null },
        uPx: { value: new Vector2(1 / w, 1 / h) },
        uExt: { value: ext },
        uDrops: { value: Array.from({ length: DROPS }, () => new Vector4()) },
      },
      vertexShader: /* glsl */ `
        out vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        in vec2 vUv;
        out vec4 outColor;
        uniform sampler2D uPrev;
        uniform vec2 uPx, uExt;
        uniform vec4 uDrops[${DROPS}];
        void main() {
          vec2 c = texture(uPrev, vUv).rg; // hauteur, vitesse
          float around = (texture(uPrev, vUv + vec2(uPx.x, 0.)).r + texture(uPrev, vUv - vec2(uPx.x, 0.)).r
                        + texture(uPrev, vUv + vec2(0., uPx.y)).r + texture(uPrev, vUv - vec2(0., uPx.y)).r) * .25;
          float v = (c.g + (around - c.r) * .95) * .988;
          float h = (c.r + v) * .9985;
          vec2 p = (vUv * 2. - 1.) * uExt;
          for (int i = 0; i < ${DROPS}; i++) {
            float d = length(p - uDrops[i].xy) / max(uDrops[i].z, .01);
            h += uDrops[i].w * (1. - d * d * .5) * exp(-d * d);
          }
          // Les bords absorbent : aucune onde ne revient
          vec2 q = min(vUv, 1. - vUv);
          float rim = smoothstep(0., .09, min(q.x, q.y));
          outColor = vec4(clamp(h, -9., 9.) * mix(.9, 1., rim), v * mix(.9, 1., rim), 0., 1.);
        }
      `,
    });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.sim);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);

    // Les sommets se serrent autour du mot et s'écartent vers l'horizon
    const geo = new PlaneGeometry(2, 2, 220, 120);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setXYZ(i, ext.x * (x * 1.1 + x ** 5 * 6), 0, ext.y * (z * 1.1 + z ** 5 * 11));
    }
    const material = new ShaderMaterial({
      uniforms: {
        uWave: { value: null },
        uMirror: { value: this.mirror.texture },
        uProject: { value: new Matrix4() },
        uExt: { value: ext },
        uPx: { value: new Vector2(1 / w, 1 / h) },
        uTime: { value: 0 },
        uFar: { value: 1000 },
        uSwell: { value: 1 },
      },
      vertexShader: /* glsl */ `
        uniform sampler2D uWave;
        uniform mat4 uProject;
        uniform vec2 uExt;
        varying vec4 vMirror;
        varying vec3 vPos;
        void main() {
          vec3 p = position;
          vec2 uv = p.xz / uExt * .5 + .5;
          vec2 q = min(uv, 1. - uv);
          p.y += texture2D(uWave, uv).r * smoothstep(0., .05, min(q.x, q.y));
          vPos = p;
          vMirror = uProject * vec4(position, 1.);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uWave, uMirror;
        uniform vec2 uExt, uPx;
        uniform float uTime, uFar, uSwell;
        varying vec4 vMirror;
        varying vec3 vPos;

        // Houle : quelques trains de vagues, dérivés à la main
        vec2 swell(vec2 p) {
          vec2 g = vec2(0.);
          float bend = p.x * .013;
          #define TRAIN(k, speed, size, shift) g += normalize(k) * size * cos(dot(p, k) + uTime * speed + sin(bend + shift) * 1.6)
          TRAIN(vec2(.021, .034), .55, .055, 0.);
          TRAIN(vec2(-.032, .051), .8, .042, 2.1);
          TRAIN(vec2(.071, .044), 1.15, .03, 4.2);
          TRAIN(vec2(-.052, .112), 1.5, .026, 6.3);
          TRAIN(vec2(.13, .15), 2.1, .016, 8.4);
          return g;
        }

        void main() {
          vec2 uv = vPos.xz / uExt * .5 + .5;
          vec2 q = min(uv, 1. - uv);
          float inside = smoothstep(0., .06, min(q.x, q.y));
          vec2 cell = 2. * uExt * uPx;
          vec2 slope = vec2(texture2D(uWave, uv + vec2(uPx.x, 0.)).r - texture2D(uWave, uv - vec2(uPx.x, 0.)).r,
                            texture2D(uWave, uv + vec2(0., uPx.y)).r - texture2D(uWave, uv - vec2(0., uPx.y)).r) / (2. * cell) * inside;
          float far = length(vPos.xz - cameraPosition.xz);
          float calm = 1. - smoothstep(uFar * .35, uFar, far);
          slope = slope * 1.15 + swell(vPos.xz) * uSwell * calm;
          vec3 n = normalize(vec3(-slope.x, 1., -slope.y));
          vec3 v = normalize(cameraPosition - vPos);
          vec3 r = reflect(-v, n);

          vec3 page = vec3(46., 59., 255.) / 255.;
          vec3 deep = vec3(.045, .06, .62);
          // Le ciel est la page ; une longue boîte à lumière s'y reflète et découpe les vagues
          float bar = smoothstep(.20, .30, r.y) * (1. - smoothstep(.42, .62, r.y)) * smoothstep(1.1, .1, abs(r.x));
          vec3 sky = mix(page, vec3(.62, .68, 1.), bar * .85);
          vec2 m = vMirror.xy / vMirror.w + n.xz * vec2(.34, .5) * clamp(260. / vMirror.w, .25, 1.4);
          vec4 seen = texture2D(uMirror, clamp(m, .001, .999));
          vec3 mirrored = mix(sky, pow(max(seen.rgb, 0.), vec3(1. / 2.2)), clamp(seen.a, 0., 1.));
          // Près de la caméra le reflet s'efface : le texte du bas de page reste lisible
          mirrored = mix(mirrored, sky, smoothstep(40., 150., vPos.z) * .8);
          float fresnel = .16 + .84 * pow(1. - max(dot(n, v), 0.), 3.2);
          vec3 col = mix(mix(deep, page, .42), mirrored, clamp(fresnel, 0., 1.));
          // Crêtes plus claires, éclats de lampe
          col += vec3(.10, .13, .2) * smoothstep(.02, .3, slope.y) * calm;
          vec3 lamp = normalize(vec3(-.35, .62, -.7));
          col += vec3(.85, .9, 1.) * pow(max(dot(r, lamp), 0.), 260.) * 1.1 * calm;
          // L'horizon se fond dans la page
          col = mix(col, page, smoothstep(uFar * .3, uFar, far));
          gl_FragColor = vec4(col, 1.);
        }
      `,
    });
    this.mesh = new Mesh(geo, material);
    this.mesh.frustumCulled = false;
  }

  /** Une goutte (ou une poussée) : rayon en unités, force > 0 vers le haut */
  drop(x: number, z: number, radius: number, force: number) {
    if (this.queue.length < 40) this.queue.push(new Vector4(x, z, radius, force));
  }

  step(renderer: WebGLRenderer, time: number) {
    const u = this.sim.uniforms;
    // Deux pas par image : les ondes vont plus vite sans devenir instables
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < DROPS; i++) {
        const d = k === 0 ? this.queue.shift() : undefined;
        if (d) u.uDrops.value[i].copy(d);
        else u.uDrops.value[i].set(0, 0, 1, 0);
      }
      u.uPrev.value = this.a.texture;
      renderer.setRenderTarget(this.b);
      renderer.render(this.scene, this.flat);
      [this.a, this.b] = [this.b, this.a];
    }
    renderer.setRenderTarget(null);
    this.mesh.material.uniforms.uWave.value = this.a.texture;
    this.mesh.material.uniforms.uTime.value = time;
  }

  /** La caméra vue depuis l'autre côté de l'eau */
  reflected(camera: PerspectiveCamera) {
    const { eye, look } = this;
    camera.updateMatrixWorld();
    camera.getWorldDirection(look).add(camera.position);
    eye.position.set(camera.position.x, -camera.position.y, camera.position.z);
    eye.up.set(0, -1, 0);
    eye.lookAt(look.x, -look.y, look.z);
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    eye.updateMatrixWorld();
    this.mesh.material.uniforms.uProject.value
      .copy(this.bias)
      .multiply(eye.projectionMatrix)
      .multiply(eye.matrixWorldInverse);
    return eye;
  }

  dispose() {
    this.a.dispose();
    this.b.dispose();
    this.mirror.dispose();
    this.sim.dispose();
    this.quad.geometry.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
