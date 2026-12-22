import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { weather, makePaving } from './materials.js';

const HALF = 3.35; // centre line to house front
const FRONT = 2.86; // house origin to its own front
const ORDER = ['wood', 'trim', 'tile', 'cloth', 'paper', 'plaster'];
const WIDTHS = { houseA: 5.72, houseB: 4.52, houseC: 6.32 };

function mulberry(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// The street bends gently left, so the far end closes itself off and the pagoda rises over the roofs.
export const bend = (z) => (z < 0 ? -0.0026 * z * z : 0);
const slope = (z) => (z < 0 ? -0.0052 * z : 0);

export async function makeStreet(scene) {
  const rand = mulberry(18);
  const gltf = await new GLTFLoader().loadAsync('./street.glb');
  gltf.scene.updateMatrixWorld(true);
  const props = {}; // prop name -> [{ geometry, kind, material }]
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    let n = o; while (n && !/^[a-zA-Z]+_/.test(n.name)) n = n.parent;
    const geometry = o.geometry.clone().applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(geometry.attributes)) if (k !== 'position' && k !== 'normal') geometry.deleteAttribute(k);
    (props[n.name.split('_')[0]] ??= []).push({ geometry: geometry.index ? geometry.toNonIndexed() : geometry, kind: o.material.name.split('_')[0], material: o.material });
  });

  // Everything that stands still is merged by material: the whole street is about a dozen draw calls.
  const batches = {}, materials = {};
  const materialFor = (kind, source) => {
    if (materials[kind]) return materials[kind];
    const m = weather(source.clone(), kind);
    if (kind === 'paper') { m.color.set(0x7a6040); m.emissiveIntensity = 1.7; }
    return (materials[kind] = m);
  };
  const tinted = (geometry, tint, lit) => {
    const n = geometry.attributes.position.count, a = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { a[i * 2] = tint; a[i * 2 + 1] = lit; }
    return geometry.setAttribute('aTint', new THREE.BufferAttribute(a, 2));
  };
  const m4 = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  const place = (name, x, y, z, ry = 0, { tint = 1, lit = 1, scale = 1 } = {}) => {
    m4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, ry), new THREE.Vector3(scale, scale, scale));
    for (const p of props[name]) {
      materialFor(p.kind, p.material);
      (batches[p.kind] ??= []).push(tinted(p.geometry.clone().applyMatrix4(m4), tint, lit));
    }
  };

  const lanterns = [];
  const addLantern = (x, y, z, light) => lanterns.push({ x, y, z, light, red: lanterns.length % 3 === 1, phase: rand() * 10 });

  // Two rows of houses. Each side has its own order so nothing lines up across the street.
  const rows = [[-1, 'CABACBABCABCBA', 31], [1, 'BCABACBCABACBC', 29]];
  for (const [side, order, start] of rows) {
    let z = start;
    [...order].forEach((letter, i) => {
      const name = 'house' + letter, w = WIDTHS[name], zc = z - w / 2;
      z -= w + 0.03 + (rand() < 0.2 ? 0.35 : 0);
      const set = HALF + FRONT + rand() * 0.22, ry = (side < 0 ? Math.PI / 2 : -Math.PI / 2) + slope(zc);
      const x = bend(zc) + side * set;
      const lit = rand() < 0.2 ? 0.05 : 0.5 + rand() * 0.6;
      place(name, x, 0, zc, ry, { tint: 0.8 + rand() * 0.45, lit });
      // local -> world for things that belong to this house; `along` runs down the front, `out` into the street
      const at = (along, out) => new THREE.Vector3(along, 0, FRONT + out).applyAxisAngle(up, ry).add(new THREE.Vector3(x, 0, zc));
      const door = { A: 1.8, B: -1.2, C: -1.2 }[letter];
      if (lit > 0.1) { const p = at(door + (letter === 'B' ? 1.15 : letter === 'A' ? -1.15 : 2.0), 0.78); addLantern(p.x, 2.84, p.z, zc < 13 && zc > -25 && i % 2 === (side < 0 ? 0 : 1)); }
      if (letter !== 'B' && lit > 0.1) { const p = at(letter === 'C' ? -2.75 : -1.6, 0.78); addLantern(p.x, 2.84, p.z, false); }
      if (rand() < 0.55) { const p = at(door - 0.98, 0.42); place('andon', p.x, 0, p.z, ry, { lit: 1.1 }); }
      if (letter === 'A' && rand() < 0.8) { const p = at(-1.3, 0.48); place('bench', p.x, 0, p.z, ry + (rand() - 0.5) * 0.06); }
      if (letter === 'B') for (let k = 0; k < 2; k++) { const p = at(0.7 + k * 0.7, 0.42 + rand() * 0.1); place('barrel', p.x, 0, p.z, rand() * 6, { tint: 0.8 + rand() * 0.4 }); }
      for (let k = 0, n = 1 + Math.floor(rand() * 3); k < n; k++) { const p = at((letter === 'B' ? 1.85 : 2.2) - (letter === 'A' ? 4.6 : 0) - k * 0.5, 0.4 + rand() * 0.12); place('pot', p.x, 0, p.z, rand() * 6, { scale: 0.75 + rand() * 0.55 }); }
    });
  }
  // a house across each end closes the view; the pagoda stands behind the far one
  place('houseC', bend(-49) - 1.2, 0, -51.5, 0.24, { lit: 0.8 });
  place('houseA', 0.5, 0, 38, Math.PI, { lit: 0.9 });
  place('pagoda', -8.2, 0, -62, 0.35, { tint: 0.85 });

  for (const [kind, list] of Object.entries(batches)) {
    const mesh = new THREE.Mesh(mergeGeometries(list), materials[kind]);
    mesh.castShadow = kind !== 'paper'; mesh.receiveShadow = true;
    mesh.renderOrder = ORDER.indexOf(kind); // nearest layers first, so covered walls are skipped
    scene.add(mesh);
  }

  makeGround(scene, rand);
  makeTrees(scene, rand);
  return makeLanterns(scene, props.lantern, lanterns);
}

function makeGround(scene, rand) {
  const L = 26.4, pos = [], uv = [], idx = [];
  for (let i = 0, z = 36; z >= -56; z -= 1, i++) {
    for (const s of [-1, 1]) { pos.push(bend(z) + s * (HALF + 0.3), 0, z); uv.push(s < 0 ? 0 : 1, -z / L); }
    if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const road = new THREE.Mesh(g, makePaving(HALF * 2 + 0.6, L, rand));
  const earth = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x20231f, roughness: 1 }));
  earth.position.y = -0.03;
  road.renderOrder = 7; earth.renderOrder = 8;
  road.receiveShadow = earth.receiveShadow = true;
  scene.add(road, earth);
}

// Dark tree crowns behind the roofs, made of small leaf cards so the edge against the sky is broken.
function makeTrees(scene, rand) {
  const crowns = [[-19, 5.6, -44, 3.6], [-1.5, 5.2, -58, 3.4], [2.5, 4.8, -61, 3], [11, 6.4, -24, 3.2], [-13.5, 6.2, -9, 3.0], [12.5, 6.6, 6, 3.4], [-13, 6.4, 22, 3.4]];
  const per = 2600, leaf = new THREE.PlaneGeometry(0.34, 0.42), mat = new THREE.MeshStandardMaterial({ color: 0x3a5534, roughness: 0.9, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(leaf, mat, crowns.length * per), o = new THREE.Object3D(), c = new THREE.Color();
  crowns.forEach(([x, y, z, r], t) => {
    const lobes = Array.from({ length: 9 }, () => [(rand() - 0.5) * 1.5 * r, (rand() - 0.35) * 1.1 * r, (rand() - 0.5) * 1.5 * r, r * (0.35 + rand() * 0.25)]);
    for (let i = 0; i < per; i++) {
      const l = lobes[i % 9], a = rand() * 6.283, h = rand() * 2 - 1, k = Math.sqrt(1 - h * h), d = l[3] * (0.45 + rand() * 0.6);
      o.position.set(x + l[0] + Math.cos(a) * k * d, y + l[1] + h * d * 0.75, z + l[2] + Math.sin(a) * k * d);
      o.rotation.set(rand() * 6, rand() * 6, rand() * 6); o.updateMatrix();
      mesh.setMatrixAt(t * per + i, o.matrix);
      mesh.setColorAt(t * per + i, c.setHSL(0.24 + rand() * 0.07, 0.4, 0.45 + rand() * 0.5));
    }
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, y, 8), new THREE.MeshStandardMaterial({ color: 0x2a211a, roughness: 1 }));
    trunk.position.set(x, y / 2, z); scene.add(trunk);
  });
  scene.add(mesh);
}

function makeLanterns(scene, parts, spots) {
  const build = (red) => parts.map((p) => {
    const g = p.geometry.clone(), m = p.material.clone();
    if (p.kind === 'paper') {
      m.color.set(red ? 0x6b1c12 : 0x6b5236); m.emissiveIntensity = red ? 2.2 : 1.75;
      if (red) m.emissive.set(0xff3a1a);
      // brightest around the flame, darker toward the caps
      m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = position.y;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat k = 1.0 - abs(vY + 0.68) / 0.32; totalEmissiveRadiance *= (0.32 + 0.9 * smoothstep(0.0, 1.0, k)) * (0.86 + 0.14 * sin(vY * 168.0));');
      };
    }
    return [g, m];
  });
  const cream = build(false), red = build(true);
  const items = spots.map((s) => {
    const group = new THREE.Group();
    group.position.set(s.x, s.y, s.z);
    group.scale.setScalar(1.15);
    for (const [g, m] of s.red ? red : cream) group.add(new THREE.Mesh(g, m));
    let light = null;
    if (s.light) { light = new THREE.PointLight(s.red ? 0xff8a58 : 0xffa460, 10, 11, 2); light.position.y = -0.7; group.add(light); }
    scene.add(group);
    return { group, light, phase: s.phase };
  });
  return {
    update(t) {
      for (const { group, light, phase } of items) {
        const gust = 0.5 + 0.5 * Math.sin(t * 0.23 + group.position.z * 0.09); // one breeze travels down the street
        group.rotation.z = Math.sin(t * 1.55 + phase) * 0.1 * gust;
        group.rotation.x = Math.sin(t * 1.2 + phase * 2) * 0.075 * gust;
        if (light) light.intensity = 10 * (1 + 0.06 * Math.sin(t * 7.3 + phase) + 0.04 * Math.sin(t * 17.1 + phase * 3));
      }
    },
  };
}
