import { loadSettings, saveSettings } from './lib/settings.js';

const $ = (id) => document.getElementById(id);
const METER_RANGE = 30; // degrees shown on each side of the meter

const formats = {
  angleThreshold: (v) => `${v}°`,
  minSpeed: (v) => `${v}°/s`,
  cooldownMs: (v) => `${v} ms`,
};

let settings;
let running = false;

function showMessage(text) {
  $('message').hidden = !text;
  $('message').textContent = text || '';
}

function render() {
  $('state').textContent = running ? 'On' : 'Off';
  $('state').classList.toggle('on', running);
  $('toggle').textContent = running ? 'Stop' : 'Start';
  $('toggle').classList.toggle('stop', running);
  $('calibrate').disabled = !running;
  if (!running) {
    $('face').textContent = 'No camera';
    $('fps').textContent = '';
  }
  for (const [key, format] of Object.entries(formats)) {
    $(key).value = settings[key];
    $(`${key}Value`).textContent = format(settings[key]);
  }
  $('swapDirections').checked = settings.swapDirections;
  drawZones();
}

// Shade the part of the meter where a flick can fire.
function drawZones() {
  const share = Math.max(0, 50 - (settings.angleThreshold / METER_RANGE) * 50);
  $('zoneUp').style.width = `${share}%`;
  $('zoneDown').style.width = `${share}%`;
}

async function updateSetting(key, value) {
  settings = { ...settings, [key]: value };
  render();
  await saveSettings(settings);
  chrome.runtime.sendMessage({ target: 'offscreen', type: 'settings', settings }).catch(() => {});
}

for (const key of Object.keys(formats)) {
  $(key).addEventListener('input', (e) => updateSetting(key, Number(e.target.value)));
}
$('swapDirections').addEventListener('change', (e) => updateSetting('swapDirections', e.target.checked));

$('toggle').addEventListener('click', async () => {
  $('toggle').disabled = true;
  showMessage(running ? '' : 'Starting camera…');
  try {
    const result = await chrome.runtime.sendMessage({ type: running ? 'stop' : 'start' });
    if (!running && !result?.ok) {
      showMessage(
        result?.error === 'NotAllowedError'
          ? 'Allow camera access in the tab that just opened, then start again.'
          : `Could not start: ${result?.message || result?.error || 'unknown error'}`,
      );
    } else {
      showMessage(running ? '' : 'Look at the screen normally and click "Set neutral".');
    }
    running = (await chrome.runtime.sendMessage({ type: 'get-state' }))?.running;
  } finally {
    $('toggle').disabled = false;
    render();
  }
});

$('calibrate').addEventListener('click', () => {
  chrome.runtime.sendMessage({ target: 'offscreen', type: 'calibrate' }).catch(() => {});
  showMessage('Neutral position set.');
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.source !== 'offscreen' || msg.type !== 'status' || !running) return;
  $('face').textContent = msg.face ? 'Face found' : 'No face in view';
  $('fps').textContent = msg.fps ? `${msg.fps} fps` : '';
  if (!msg.face) return;
  const clamped = Math.max(-METER_RANGE, Math.min(METER_RANGE, msg.delta));
  $('needle').style.left = `${50 + (clamped / METER_RANGE) * 50}%`;
  $('needle').classList.toggle('fast', msg.peakSpeed >= settings.minSpeed);
  $('delta').textContent = `${msg.delta > 0 ? '+' : ''}${msg.delta.toFixed(1)}°`;
  $('speed').textContent = `${Math.round(msg.peakSpeed)}°/s`;
});

(async () => {
  settings = await loadSettings();
  running = (await chrome.runtime.sendMessage({ type: 'get-state' }))?.running;
  render();
})();
