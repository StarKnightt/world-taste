import * as THREE from 'three';

// Blue hour: the sun is 4 degrees under the horizon, behind the pagoda. It still lights the sky, so the
// afterglow, the soft key light and the fog tint all come from the same direction.
export const SUNSET = new THREE.Vector3(-0.35, 0, -1).normalize();

export function makeSky(scene) {
  scene.fog = new THREE.FogExp2(0x4a5070, 0.012);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uSun: { value: SUNSET } },
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec3 vDir; uniform vec3 uSun;
        float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(vec3(i, 0.)), hash(vec3(i + vec2(1, 0), 0.)), f.x), mix(hash(vec3(i + vec2(0, 1), 0.)), hash(vec3(i + vec2(1, 1), 0.)), f.x), f.y); }
        void main() {
          vec3 d = normalize(vDir);
          float h = max(d.y, 0.0), toSun = 0.5 + 0.5 * dot(normalize(vec3(d.x, 0.0, d.z)), uSun);
          vec3 col = mix(vec3(0.075, 0.15, 0.40), vec3(0.016, 0.036, 0.15), smoothstep(0.0, 0.75, h));
          col += vec3(0.74, 0.29, 0.27) * pow(toSun, 3.0) * exp(-h * 6.0);
          col += vec3(0.05, 0.10, 0.19) * pow(toSun, 2.0) * exp(-h * 2.8);
          vec2 cp = d.xz / (h + 0.12);
          float cloud = smoothstep(0.52, 0.85, noise(cp * vec2(0.7, 2.2)) * 0.6 + noise(cp * vec2(1.9, 5.5) + 7.0) * 0.4) * smoothstep(0.03, 0.2, h);
          col = mix(col, vec3(0.25, 0.15, 0.29) + vec3(0.52, 0.16, 0.16) * pow(toSun, 4.0) * exp(-h * 3.0), cloud * 0.55);
          vec3 cell = floor(d * 190.0);
          float star = step(0.9988, hash(cell)) * smoothstep(0.45, 0.1, length(fract(d * 190.0) - 0.5));
          col += star * smoothstep(0.35, 0.8, h) * 0.45 * (1.0 - cloud);
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  sky.renderOrder = 10; // last, so only the visible sky is shaded
  scene.add(sky);

  scene.add(new THREE.HemisphereLight(0x6c80bc, 0x4a3a30, 1.8));
  const key = new THREE.DirectionalLight(0x9fb0e6, 1.0);
  key.position.copy(SUNSET).multiplyScalar(45).add(new THREE.Vector3(12, 38, -10));
  key.target.position.set(0, 0, -10);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.normalBias = 0.12;
  key.shadow.bias = -0.0008;
  key.shadow.radius = 6;
  Object.assign(key.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 150 });
  scene.add(key, key.target);

  // two ridges of hills so the street ends in air, not at an edge
  for (const [r, height, color, seed] of [[210, 26, 0x3f4a6e, 1], [330, 46, 0x5a648a, 5]]) {
    const n = 160, pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const y = height * (0.55 + 0.25 * Math.sin(a * 3 + seed) + 0.14 * Math.sin(a * 7 + seed * 2) + 0.05 * Math.sin(a * 23 + seed) + 0.02 * Math.sin(a * 61));
      pos.push(Math.cos(a) * r, -4, Math.sin(a) * r, Math.cos(a) * r, y, Math.sin(a) * r);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: false })));
  }
}
