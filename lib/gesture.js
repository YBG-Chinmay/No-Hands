// Detects quick "flick" head tilts from a stream of pitch angles.
//
// A flick is a fast tilt away from your neutral head position that crosses an
// angle threshold. Slow movements (leaning back, settling into your chair) are
// absorbed into a slowly adapting neutral baseline, so they never fire.
// After a flick fires, the detector waits for the head to come back toward
// neutral and for the cooldown to pass before it can fire again, so the
// return movement never registers as a flick in the other direction.

export const DEFAULT_SETTINGS = {
  angleThreshold: 10, // degrees away from neutral needed to count as a flick
  minSpeed: 60, // degrees per second the tilt must reach
  cooldownMs: 300, // debounce between gestures
  swapDirections: false, // false: head up = next reel, head down = previous
};

const SMOOTHING = 0.6; // weight of the newest sample (0..1)
const SPEED_WINDOW_MS = 250; // how far back to look for the peak tilt speed
const BASELINE_TAU_MS = 2000; // time constant for the neutral position to follow you
const RETURN_FRACTION = 0.5; // head must come back within this share of the threshold
const MAX_HOLD_MS = 1500; // a tilt held this long becomes the new neutral
const SUPPRESS_RETURN_MS = 3000; // after that, ignore the move back for this long

export class FlickDetector {
  constructor(settings = {}) {
    this.settings = { ...DEFAULT_SETTINGS };
    this.updateSettings(settings);
    this.reset();
  }

  updateSettings(settings) {
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (settings[key] !== undefined) this.settings[key] = settings[key];
    }
  }

  reset() {
    this.smoothed = null;
    this.baseline = null;
    this.lastT = null;
    this.speeds = [];
    this.waitingForReturn = false;
    this.lastFire = -Infinity;
    this.suppress = null; // { dir, until }: ignore one flick in this direction
  }

  // Make the current head position the neutral one.
  calibrate() {
    if (this.smoothed !== null) this.baseline = this.smoothed;
    this.waitingForReturn = false;
    this.speeds = [];
  }

  /**
   * Feed one pitch sample.
   * @param {number} pitch degrees, positive = head tilted up
   * @param {number} t timestamp in milliseconds
   * @returns {{gesture: 'up'|'down'|null, delta: number, peakSpeed: number}}
   */
  process(pitch, t) {
    if (this.smoothed === null || this.lastT === null || t - this.lastT > 1000) {
      // First sample, or the face was lost for a while: start over from here.
      this.smoothed = pitch;
      if (this.baseline === null) this.baseline = pitch;
      this.lastT = t;
      this.speeds = [];
      return { gesture: null, delta: this.smoothed - this.baseline, peakSpeed: 0 };
    }

    const dtMs = Math.max(1, t - this.lastT);
    this.lastT = t;
    const previous = this.smoothed;
    this.smoothed += SMOOTHING * (pitch - this.smoothed);
    const speed = ((this.smoothed - previous) / dtMs) * 1000;

    this.speeds.push({ t, speed });
    while (this.speeds.length && t - this.speeds[0].t > SPEED_WINDOW_MS) this.speeds.shift();

    const { angleThreshold, minSpeed, cooldownMs } = this.settings;
    let delta = this.smoothed - this.baseline;
    let gesture = null;
    const dir = Math.sign(delta);
    const peakSpeed = Math.max(0, ...this.speeds.map((s) => s.speed * (dir || 1)));

    if (this.waitingForReturn) {
      const returned = Math.abs(delta) < angleThreshold * RETURN_FRACTION;
      if (returned && t - this.lastFire >= cooldownMs) {
        this.waitingForReturn = false;
      } else if (t - this.lastFire > MAX_HOLD_MS) {
        // Head stayed tilted: treat that as the new neutral position, and
        // don't count the eventual move back as a flick the other way.
        this.suppress = { dir: -Math.sign(this.smoothed - this.baseline), until: t + SUPPRESS_RETURN_MS };
        this.baseline = this.smoothed;
        this.waitingForReturn = false;
      }
    } else {
      if (
        Math.abs(delta) >= angleThreshold &&
        peakSpeed >= minSpeed &&
        t - this.lastFire >= cooldownMs
      ) {
        if (this.suppress && this.suppress.dir === dir && t < this.suppress.until) {
          this.suppress = null; // the return from a held tilt: swallow it
        } else {
          gesture = dir > 0 ? 'up' : 'down';
        }
        this.lastFire = t;
        this.waitingForReturn = true;
      } else {
        // Slowly follow the head so posture changes are not mistaken for flicks.
        this.baseline += (this.smoothed - this.baseline) * Math.min(1, dtMs / BASELINE_TAU_MS);
        delta = this.smoothed - this.baseline;
      }
    }

    return { gesture, delta, peakSpeed };
  }
}
