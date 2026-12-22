import * as THREE from 'three';

const NOISE = /* glsl */ `
  varying vec3 vWorld; varying vec2 vTint;
  float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
// darker where walls meet the ground and under the lower eave, since there is no ambient occlusion pass
const GROUNDED = 'diffuseColor.rgb *= mix(0.45, 1.0, smoothstep(0.0, 0.9, vWorld.y)) * mix(1.0, 0.72, smoothstep(2.2, 2.75, vWorld.y) * (1.0 - smoothstep(2.9, 3.3, vWorld.y)));';
const SURFACE = {
  wood: `float g = n3(vec3(vWorld.x * 26.0, vWorld.y * 1.4, vWorld.z * 26.0)); diffuseColor.rgb *= 0.62 + 0.75 * g; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.13, 0.135), 0.35 * n3(vWorld * 1.3)); ${GROUNDED}`,
  plaster: `diffuseColor.rgb *= 0.78 + 0.3 * n3(vWorld * 1.1) + 0.1 * n3(vWorld * 17.0); diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(0.55, 0.9, n3(vec3(vWorld.x * 4.0, vWorld.y * 0.35, vWorld.z * 4.0))); ${GROUNDED}`,
  tile: 'diffuseColor.rgb *= 0.65 + 0.6 * n3(vWorld * vec3(3.4, 7.0, 3.4)); diffuseColor.rgb *= 0.72 + 0.28 * smoothstep(0.0, 0.22, fract(vWorld.y * 7.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.085, 0.05), 0.4 * smoothstep(0.62, 0.85, n3(vWorld * 1.7)));',
  // hanging folds, and a paler band near the hem
  cloth: 'diffuseColor.rgb *= 0.55 + 0.75 * n3(vec3(vWorld.x * 9.0, vWorld.y * 0.6, vWorld.z * 9.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.4, 0.36), smoothstep(1.98, 1.99, vWorld.y) * (1.0 - smoothstep(2.03, 2.04, vWorld.y)) * 0.7);',
  stone: 'diffuseColor.rgb *= 0.6 + 0.6 * n3(vWorld * 5.0);',
};
SURFACE.trim = SURFACE.wood;

// Materials come from the glb. This adds world-space wear and a per-building tint (aTint.x) and lamp level (aTint.y).
export function weather(material, kind) {
  const surface = SURFACE[kind] ?? '';
  // paper glows unevenly: brighter low down where the lamp stands, and dimmer upstairs
  const glow = kind === 'paper'
    ? `float pool = n3(vec3(vWorld.x * 1.3, vWorld.y * 1.6, vWorld.z * 1.3)); float up = smoothstep(2.8, 3.4, vWorld.y);
       totalEmissiveRadiance *= vTint.y * (0.3 + 0.75 * pool) * (0.96 + 0.08 * n3(vWorld * 38.0)) * mix(mix(1.25, 0.55, smoothstep(0.5, 2.5, vWorld.y)), 0.5, up);
       totalEmissiveRadiance *= mix(vec3(1.0), vec3(1.0, 0.8, 0.62), 1.0 - pool);` : '';
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aTint; varying vec3 vWorld; varying vec2 vTint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = (modelMatrix * vec4(position, 1.0)).xyz; vTint = aTint;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= vTint.x; ${surface}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + glow);
  };
  material.customProgramCacheKey = () => 'street-' + kind;
  return material;
}

// Long granite slabs laid across the street in staggered rows, worn smooth down the middle.
export function makePaving(width, length, rand) {
  const W = 1024, H = 4096, px = W / width, layers = ['color', 'bump', 'rough'].map(() => Object.assign(document.createElement('canvas'), { width: W, height: H }));
  const [c, b, r] = layers.map((l) => l.getContext('2d'));
  c.fillStyle = '#2c2b2a'; b.fillStyle = '#000'; r.fillStyle = '#fff';
  for (const g of [c, b, r]) g.fillRect(0, 0, W, H);
  const rows = Math.round(length / 0.34), rh = H / rows;
  for (let j = 0; j < rows; j++) {
    for (let x = -rand() * 0.8 * px; x < W;) {
      const w = (0.45 + rand() * 0.6) * px, tone = 96 + rand() * 40, warm = 4 + rand() * 12, worn = 1 - Math.abs((x + w / 2) / W - 0.5) * 2;
      c.fillStyle = `rgb(${tone + warm},${tone + warm * 0.55},${tone - warm * 0.6})`;
      b.fillStyle = `rgb(${[0, 0, 0].map(() => 165 + rand() * 60).join()})`;
      const rough = 200 - worn * 80 + rand() * 34;
      r.fillStyle = `rgb(${rough},${rough},${rough})`;
      for (const g of [c, b, r]) { g.beginPath(); g.roundRect(x + 1, j * rh + 1, w - 2, rh - 2, 3); g.fill(); }
      x += w;
    }
  }
  for (let i = 0; i < 60000; i++) { const v = rand() > 0.5 ? 255 : 0; c.fillStyle = `rgba(${v},${v},${v},0.07)`; c.fillRect(rand() * W, rand() * H, 1 + rand() * 3, 1 + rand() * 3); }
  const [map, bumpMap, roughnessMap] = layers.map((l) => {
    const t = new THREE.CanvasTexture(l);
    t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16;
    return t;
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, bumpMap, roughnessMap, bumpScale: 2.2, roughness: 0.85 });
}
