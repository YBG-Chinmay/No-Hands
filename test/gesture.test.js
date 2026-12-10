import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FlickDetector } from '../lib/gesture.js';
import { pitchFromLandmarks } from '../lib/pitch.js';

const FRAME_MS = 33;

// Feed a list of [durationMs, targetPitch] segments, moving linearly between
// targets, and collect the gestures that fire.
function run(detector, segments, { start = 0, noise = 0 } = {}) {
  const gestures = [];
  let t = 1000;
  let pitch = start;
  let seed = 1;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  detector.process(pitch, t);
  for (const [duration, target] of segments) {
    const from = pitch;
    const steps = Math.max(1, Math.round(duration / FRAME_MS));
    for (let i = 1; i <= steps; i++) {
      t += FRAME_MS;
      pitch = from + ((target - from) * i) / steps;
      const { gesture } = detector.process(pitch + noise * random(), t);
      if (gesture) gestures.push({ gesture, t });
    }
  }
  return gestures.map((g) => g.gesture);
}

const still = (ms, at = 0) => [ms, at];

test('a quick upward flick fires "up" once, including the return', () => {
  const d = new FlickDetector();
  const g = run(d, [still(1000), [150, 18], [200, 0], still(1000)]);
  assert.deepEqual(g, ['up']);
});

test('a quick downward flick fires "down"', () => {
  const d = new FlickDetector();
  const g = run(d, [still(1000), [150, -18], [200, 0], still(1000)]);
  assert.deepEqual(g, ['down']);
});

test('slowly tilting the head never fires', () => {
  const d = new FlickDetector();
  const g = run(d, [still(1000), [4000, 25], still(2000, 25), [4000, -10], still(2000, -10)]);
  assert.deepEqual(g, []);
});

test('small fast jitter below the angle threshold never fires', () => {
  const d = new FlickDetector();
  const g = run(d, [still(1000), [100, 5], [100, -5], [100, 4], [100, 0], still(1000)], { noise: 1 });
  assert.deepEqual(g, []);
});

test('two flicks separated by more than the cooldown both fire', () => {
  const d = new FlickDetector({ cooldownMs: 300 });
  const g = run(d, [still(1000), [150, 18], [200, 0], still(500), [150, 18], [200, 0], still(500)]);
  assert.deepEqual(g, ['up', 'up']);
});

test('a second flick inside the cooldown is ignored', () => {
  const d = new FlickDetector({ cooldownMs: 1000 });
  const g = run(d, [still(1000), [100, 18], [100, 0], [100, 18], [100, 0], still(1500)]);
  assert.deepEqual(g, ['up']);
});

test('holding a tilt, then returning, does not fire the opposite direction', () => {
  const d = new FlickDetector();
  const g = run(d, [still(1000), [150, 18], still(2500, 18), [150, 0], still(1500, 0)]);
  assert.deepEqual(g, ['up']);
});

test('after holding and returning, new flicks work again', () => {
  const d = new FlickDetector();
  const g = run(d, [still(1000), [150, 18], still(2500, 18), [150, 0], still(4000, 0), [150, -18], [200, 0], still(1000)]);
  assert.deepEqual(g, ['up', 'down']);
});

test('higher angle threshold ignores a modest flick', () => {
  const d = new FlickDetector({ angleThreshold: 20 });
  const g = run(d, [still(1000), [150, 15], [200, 0], still(1000)]);
  assert.deepEqual(g, []);
});

test('pitch is about zero facing the camera and positive with the chin forward', () => {
  const level = [];
  level[10] = { x: 0.5, y: 0.3, z: 0 };
  level[152] = { x: 0.5, y: 0.7, z: 0 };
  assert.ok(Math.abs(pitchFromLandmarks(level, 4 / 3)) < 1e-9);

  const up = [];
  up[10] = { x: 0.5, y: 0.32, z: 0.05 };
  up[152] = { x: 0.5, y: 0.66, z: -0.05 };
  assert.ok(pitchFromLandmarks(up, 4 / 3) > 10);
});
