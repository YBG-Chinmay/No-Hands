# No-Hands Reels

A Chrome extension that scrolls Instagram Reels hands-free. Your webcam watches your head:

- **Flick your head up** → next reel
- **Flick your head down** → previous reel

It reacts to quick flicks, not slow movement, so leaning back or settling into your chair does nothing. Everything runs on your computer: video never leaves the browser.

## Install (no Chrome Web Store needed)

1. Get the code onto your Mac:
   ```bash
   cd ~/Desktop && git clone https://github.com/YBG-Chinmay/No-Hands.git
   ```
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the `No-Hands` folder on your Desktop.
5. Pin the extension (puzzle-piece icon → pin) so its button is easy to reach.

After you change the code, click the reload icon on the extension's card in `chrome://extensions`.

## Use it

1. Open [instagram.com/reels](https://www.instagram.com/reels/).
2. Click the extension's button, then **Start**. The first time, a tab opens asking for camera access; click **Allow camera**. If macOS blocks it, turn on Google Chrome under System Settings → Privacy & Security → Camera.
3. Look at the screen normally and click **Set neutral**.
4. Flick your head up or down. A small pill in the bottom-right of Instagram flashes ↓ or ↑ when a gesture is detected.

Turn it on or off without the popup with **⌥ Option + ⇧ Shift + H** (change it at `chrome://extensions/shortcuts`). Clicking **Stop** turns the camera off.

## Tuning

The popup shows a live meter: the needle is your head tilt relative to neutral and turns green when you move fast enough. A flick fires when the needle reaches a shaded zone while green.

| Setting | Default | What it does |
| --- | --- | --- |
| Tilt needed | 10° | How far from neutral your head has to go |
| Flick speed needed | 60°/s | How fast the tilt has to be; raise it if slow nods trigger scrolls |
| Cooldown | 300 ms | Minimum time between gestures (the debounce) |
| Swap directions | off | Head down = next reel instead |

Settings are saved in IndexedDB and apply immediately.

## How it works

| File | Role |
| --- | --- |
| `offscreen.js` | Hidden page that owns the webcam, runs MediaPipe Face Landmarker on each frame and turns head pitch into gestures |
| `lib/pitch.js` | Head pitch from the forehead and chin landmarks |
| `lib/gesture.js` | Flick detector: adaptive neutral baseline, angle + speed thresholds, cooldown, and ignoring the return movement |
| `lib/settings.js` | Settings in IndexedDB |
| `background.js` | Starts/stops the camera page and forwards gestures to the Instagram tab you're looking at |
| `content.js` | On instagram.com: scrolls to the next/previous video and shows the on-screen indicator |
| `popup.*` | Start/stop, calibration, live meter and settings |
| `permission.*` | One-time camera permission page (hidden pages can't show Chrome's prompt) |
| `vendor/mediapipe/` | MediaPipe Tasks Vision 1.3.0 and the face model, bundled because extensions can't load code from the web |

## Development

```bash
npm test          # unit tests for the flick detector (Node 18+)
npm run vendor    # re-download the MediaPipe files
```
