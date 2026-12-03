import assert from 'node:assert/strict';
import test from 'node:test';
import { installWorldTaste } from '../skills/world-taste/scripts/world-taste-hook.js';

// The hook is browser code: give it the few globals it touches.
const page = (search = '') => {
  globalThis.window = {};
  globalThis.location = { search };
  globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
};

const cameras = {
  hero: { position: [0, 2, 12], target: [0, 1.5, 0] },
  wide: { position: [30, 6, 30], target: [0, 2, 0], fov: 40 },
};

test('setView places the camera for any engine, with the shot and its name', async () => {
  page();
  const calls = [];
  installWorldTaste({ cameras, setView: async (shot, name) => { calls.push([name, shot]); return 'placed'; } });

  assert.deepEqual(window.__worldTaste.cameras, ['hero', 'wide']);
  assert.equal(await window.__worldTaste.setCamera('wide'), 'placed');
  assert.deepEqual(calls, [['wide', cameras.wide]]);
});

test('a three.js camera is still moved by the hook', () => {
  page();
  const log = [];
  const camera = {
    isObject3D: true,
    fov: 50,
    position: { set: (...p) => log.push(['position', p]) },
    lookAt: (...t) => log.push(['lookAt', t]),
    updateProjectionMatrix: () => log.push(['projection']),
  };
  installWorldTaste({ camera, cameras });

  window.__worldTaste.setCamera('wide');

  assert.deepEqual(log, [['position', [30, 6, 30]], ['lookAt', [0, 2, 0]], ['projection']]);
  assert.equal(camera.fov, 40);
});

test('a camera that is not a three.js object is refused instead of taking wrong shots', () => {
  page();
  // Shaped like a PlayCanvas entity: position.set() exists but moves nothing.
  const entity = { position: { set() {} }, setPosition() {}, lookAt() {} };

  assert.throws(() => installWorldTaste({ camera: entity, cameras }), /setView/);
  assert.equal(window.__worldTaste, undefined);
  assert.throws(() => installWorldTaste({ cameras }), /setView/);
});

test('?cam= starts the page on that camera through setView', () => {
  page('?cam=hero&hud=0');
  const names = [];
  installWorldTaste({ cameras, setView: (shot, name) => names.push(name) });

  assert.deepEqual(names, ['hero']);
});
