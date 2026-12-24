import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  type Material,
  type Texture,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';

/**
 * Les programmes qui floutent les reflets sont longs à compiler (0,7 s à la première visite) et three les compile
 * au moment de s'en servir, page figée. On les lui fait compiler d'avance, en arrière-plan. Il n'offre pas de
 * fonction pour cela : si ses champs internes changent de nom, on se contente de la version lente.
 */
async function prepare(renderer: WebGLRenderer, pmrem: PMREMGenerator, scene: Scene) {
  const inner = pmrem as unknown as {
    _setSize?: (size: number) => void;
    _allocateTargets?: () => WebGLRenderTarget;
    _ggxMaterial?: Material;
    _blurMaterial?: Material;
  };
  if (!inner._setSize || !inner._allocateTargets) return;
  inner._setSize(256);
  const target = inner._allocateTargets();
  // Des positions et rien d'autre, comme les plans de three : une géométrie avec normales donne d'autres programmes
  const shape = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
  const blurs = [inner._ggxMaterial, inner._blurMaterial].filter((m) => !!m).map((m) => new Mesh(shape, m));
  const camera = new PerspectiveCamera();
  renderer.setRenderTarget(target);
  const ready = [scene, new Scene().add(...blurs)].map((s) => renderer.compileAsync(s, camera));
  renderer.setRenderTarget(null);
  await Promise.all(ready);
  target.dispose();
}

/** Un studio photo : une pièce claire et froide, de grandes boîtes à lumière. Sert de reflets à l'émail. */
export async function studio(renderer: WebGLRenderer): Promise<Texture> {
  const scene = new Scene();
  const wall = (color: number, k: number) =>
    new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k), side: BackSide });
  // droite, gauche, plafond, sol, derrière la caméra, fond
  scene.add(
    new Mesh(new BoxGeometry(20, 14, 20), [
      wall(0x9aa6d4, 0.62),
      wall(0xc9d2ee, 0.8),
      wall(0xf2f5ff, 1.1),
      wall(0x5a66a8, 0.36),
      wall(0x8f9ccf, 0.2),
      wall(0xdfe5f7, 0.9),
    ]),
  );
  const light = (w: number, h: number, k: number, x: number, y: number, z: number) => {
    const m = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ color: new Color(0xffffff).multiplyScalar(k) }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  light(9, 3.2, 9, -2, 6.4, 5); // grande boîte au-dessus, devant
  light(1.1, 8, 11, -8.5, 1, 4); // bandeau gauche
  light(0.5, 7, 13, 8.8, 0.5, 5.5); // filet droit
  light(3.5, 1, 5, 4, -3.5, 8); // débouchage bas

  const pmrem = new PMREMGenerator(renderer);
  await prepare(renderer, pmrem, scene);
  const target = pmrem.fromScene(scene, 0.02);
  pmrem.dispose();
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
  });
  return target.texture;
}

export type GlazeUniforms = {
  uTime: { value: number };
  /** Hauteur de l'émail, lettre par lettre (elles sortent de l'eau l'une après l'autre) */
  uWet: { value: number[] };
  /** Hauteur sous laquelle rien n'est dessiné (reflets dans l'eau) */
  uCut: { value: number };
};

/**
 * Porcelaine blanche, trempée dans l'émail de cobalt.
 * L'émail a une vraie épaisseur : il accroche la lumière sur son bord, se charge là où il s'arrête
 * et s'éclaircit sur les arêtes, comme sur une pièce cuite.
 */
export function porcelain(env: Texture): { material: MeshPhysicalMaterial; uniforms: GlazeUniforms } {
  const uniforms: GlazeUniforms = {
    uTime: { value: 0 },
    uWet: { value: [0, 0, 0, 0] },
    uCut: { value: -1e6 },
  };
  const material = new MeshPhysicalMaterial({
    color: 0xd3daee,
    roughness: 0.16,
    specularIntensity: 0.35,
    metalness: 0,
    envMap: env,
    envMapIntensity: 1,
  });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aLetter;\nvarying vec3 vWord;\nvarying vec3 vFace;\nvarying float vLetter;\nvarying float vHeight;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvWord = position;\nvFace = normal;\nvLetter = aLetter;\nvHeight = (modelMatrix * vec4(position, 1.)).y;',
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vWord;
        varying vec3 vFace;
        varying float vLetter;
        varying float vHeight;
        uniform mat3 normalMatrix;
        uniform float uWet[4];
        uniform float uCut, uTime;

        float glazeField(vec2 p, float level) {
          float edge = sin(p.x * .043 + uTime * .22) * 1.9
                     + sin(p.x * .105 - uTime * .16 + 1.7) * .9
                     + sin(p.x * .019 + 4.) * 2.4;
          return clamp(.5 + (level + edge - p.y) / 15., 0., 1.4);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        if (vHeight < uCut) discard;
        float level = uWet[int(vLetter + .5)];
        float gf = glazeField(vWord.xy, level);
        float gw = max(fwidth(gf) * .8, .004);
        float glaze = smoothstep(.5 - gw, .5 + gw, gf);
        float pool = smoothstep(.5, .56, gf) * (1. - smoothstep(.56, .86, gf));
        float arris = 1. - abs(normalize(vFace).z);
        arris = smoothstep(.12, .6, arris) * (1. - smoothstep(.72, 1., arris));
        vec3 cobalt = vec3(.014, .027, 1.25);
        vec3 cobaltDeep = vec3(.006, .010, .5);
        vec3 cobaltThin = vec3(.08, .14, 1.3);
        vec3 glazeColor = mix(cobalt, cobaltDeep, pool * .75);
        glazeColor = mix(glazeColor, cobaltThin, arris * .55);
        diffuseColor.rgb = mix(diffuseColor.rgb, glazeColor, glaze);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .5, glaze);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        // Une surface tournée à la main n'est jamais parfaitement plane
        vec2 warp = vec2(cos(vWord.x * .052 + vWord.y * .021), cos(vWord.y * .061 - vWord.x * .017 + 1.3)) * .018;
        normal = normalize(normal + vec3(warp, 0.));
        // Le relief de l'émail, dérivé dans le plan du mot : des pentes continues, donc des reflets sans crénelage.
        // Dans l'eau, il ne se voit pas.
        if (uCut < -1e5 && gf > .25 && gf < 1.15) {
          const float e = .45;
          float h = smoothstep(.42, .9, gf);
          vec2 slope = vec2(smoothstep(.42, .9, glazeField(vWord.xy + vec2(e, 0.), level)) - h,
                            smoothstep(.42, .9, glazeField(vWord.xy + vec2(0., e), level)) - h) * 1.5 / e;
          vec3 g = normalMatrix * vec3(slope, 0.);
          normal = normalize(normal - (g - dot(g, normal) * normal));
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        // Deux bandeaux de studio derrière la caméra : leur reflet balaie les faces quand le mot pivote.
        // Calculés ici plutôt que lus dans la carte d'environnement : nets à toute distance.
        vec3 mirror = reflect(-normalize(vViewPosition), normal);
        vec2 q = mirror.xy / max(mirror.z, .05);
        float along = q.x * .87 + q.y * .5;
        float soft = max(fwidth(along) * 1.5, .006);
        float strips = smoothstep(.055 - soft, .055 + soft, along) * (1. - smoothstep(.135 - soft, .135 + soft, along))
                     + smoothstep(.155 - soft, .155 + soft, along) * (1. - smoothstep(.172 - soft, .172 + soft, along))
                     + .6 * smoothstep(-.21 - soft, -.21 + soft, along) * (1. - smoothstep(-.17 - soft, -.17 + soft, along));
        outgoingLight += strips * step(.05, mirror.z) * mix(vec3(.10, .105, .12), vec3(.075, .095, .2), glaze);
        #include <opaque_fragment>`,
      );
  };
  return { material, uniforms };
}
