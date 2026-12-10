// Hidden page that owns the webcam: runs MediaPipe Face Landmarker on each
// frame, turns head pitch into flick gestures and reports them to the
// background service worker. Closing this page turns the camera off.

import { FaceLandmarker, FilesetResolver } from './vendor/mediapipe/vision_bundle.mjs';
import { FlickDetector } from './lib/gesture.js';
import { pitchFromLandmarks } from './lib/pitch.js';
import { loadSettings } from './lib/settings.js';

const STATUS_INTERVAL_MS = 100;

let landmarker = null;
let detector = null;
let settings = null;
let started = false;
let lastStatus = 0;
let lastTimestamp = 0;
let frames = 0;
let fps = 0;
let fpsWindowStart = 0;

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.target !== 'offscreen') return;
  switch (msg.type) {
    case 'start':
      start().then(
        () => sendResponse({ ok: true }),
        (err) => sendResponse({ ok: false, error: err?.name || 'Error', message: err?.message || String(err) }),
      );
      return true;
    case 'calibrate':
      detector?.calibrate();
      sendResponse({ ok: true });
      break;
    case 'settings':
      settings = { ...settings, ...msg.settings };
      detector?.updateSettings(settings);
      sendResponse({ ok: true });
      break;
  }
});

async function createLandmarker() {
  const fileset = await FilesetResolver.forVisionTasks(chrome.runtime.getURL('vendor/mediapipe/wasm'));
  const options = (delegate) => ({
    baseOptions: {
      modelAssetPath: chrome.runtime.getURL('vendor/mediapipe/models/face_landmarker.task'),
      delegate,
    },
    runningMode: 'VIDEO',
    numFaces: 1,
  });
  try {
    return await FaceLandmarker.createFromOptions(fileset, options('GPU'));
  } catch (err) {
    console.warn('GPU delegate unavailable, using CPU', err);
    return FaceLandmarker.createFromOptions(fileset, options('CPU'));
  }
}

async function start() {
  if (started) return;
  // Ask for the camera first: if permission is missing we want to fail fast.
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }, facingMode: 'user' },
    audio: false,
  });
  settings = await loadSettings();
  detector = new FlickDetector(settings);
  landmarker = await createLandmarker();
  started = true;
  const [track] = stream.getVideoTracks();
  runLoop(track);
}

// Frames are read through MediaStreamTrackProcessor because timers and
// requestAnimationFrame are throttled in hidden pages; a stream is not.
async function runLoop(track) {
  if (typeof MediaStreamTrackProcessor === 'undefined') {
    return runVideoLoop(track);
  }
  const processor = new MediaStreamTrackProcessor({ track, maxBufferSize: 1 });
  const reader = processor.readable.getReader();
  for (;;) {
    const { value: frame, done } = await reader.read();
    if (done) break;
    try {
      handleFrame(frame, frame.displayWidth / frame.displayHeight);
    } catch (err) {
      console.error(err);
    } finally {
      frame.close();
    }
  }
  report({ type: 'status', face: false, error: 'Camera stopped' });
}

function runVideoLoop(track) {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = new MediaStream([track]);
  video.play();
  const tick = () => {
    if (video.readyState >= 2) handleFrame(video, video.videoWidth / video.videoHeight);
    setTimeout(tick, 33);
  };
  tick();
}

function handleFrame(source, aspect) {
  const now = performance.now();
  // detectForVideo needs strictly increasing timestamps.
  const timestamp = Math.max(now, lastTimestamp + 1);
  lastTimestamp = timestamp;

  frames++;
  if (now - fpsWindowStart >= 1000) {
    fps = Math.round((frames * 1000) / (now - fpsWindowStart));
    frames = 0;
    fpsWindowStart = now;
  }

  const result = landmarker.detectForVideo(source, timestamp);
  const landmarks = result.faceLandmarks?.[0];
  if (!landmarks) {
    maybeReportStatus(now, { face: false });
    return;
  }

  const pitch = pitchFromLandmarks(landmarks, aspect);
  const { gesture, delta, peakSpeed } = detector.process(pitch, now);
  if (gesture) {
    const headUp = gesture === 'up';
    const next = settings.swapDirections ? !headUp : headUp;
    report({ type: 'gesture', head: gesture, action: next ? 'next' : 'previous' });
  }
  maybeReportStatus(now, { face: true, delta, peakSpeed });
}

function maybeReportStatus(now, status) {
  if (now - lastStatus < STATUS_INTERVAL_MS) return;
  lastStatus = now;
  report({
    type: 'status',
    fps,
    threshold: settings.angleThreshold,
    minSpeed: settings.minSpeed,
    ...status,
  });
}

function report(message) {
  chrome.runtime.sendMessage({ source: 'offscreen', ...message }).catch(() => {});
}
