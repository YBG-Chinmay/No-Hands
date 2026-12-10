# No-Hands Reels

Scroll Instagram Reels without touching your computer. No-Hands is a Chrome extension that watches your head through the webcam:

- **Flick your head up** → next reel
- **Flick your head down** → previous reel

It reacts to quick flicks, not slow movement, so leaning back or settling into your chair does nothing. All face tracking runs inside your browser: video is never recorded or sent anywhere.

## What you need

- **Google Chrome** on macOS, Windows or Linux. Other Chromium browsers (Edge, Brave, Arc) should work too, through their own extensions page.
- **A webcam**: the built-in laptop camera is fine.
- Nothing else: no account, no install script, no internet connection for the face tracking.

## Install

Chrome extensions normally come from the Chrome Web Store. This one isn't published there, so you load it yourself with Chrome's "Load unpacked" option. It takes about a minute, and no approval from Google is needed.

### 1. Download the code

**Option A: ZIP (no tools needed)**

1. Download [No-Hands-main.zip](https://github.com/YBG-Chinmay/No-Hands/archive/refs/heads/main.zip).
2. Double-click it to unzip. You get a folder called `No-Hands-main`.
3. Move that folder somewhere it can stay, like your Desktop or Documents. Chrome loads the extension from this folder every time, so don't delete it.

**Option B: git**

```bash
git clone https://github.com/YBG-Chinmay/No-Hands.git
```

### 2. Load it into Chrome

1. Go to `chrome://extensions` (type it in the address bar).
2. Turn on **Developer mode** (switch in the top-right corner).
3. Click **Load unpacked**.
4. Select the folder from step 1: the one that directly contains `manifest.json`, not a folder inside it.
5. Click the puzzle-piece icon in Chrome's toolbar and pin **No-Hands Reels** so its button is always visible.

Chrome may sometimes remind you that developer-mode extensions are on. That's expected for extensions not installed from the Web Store.

## Use it

1. Open [instagram.com/reels](https://www.instagram.com/reels/) and log in. If the tab was already open before you installed the extension, reload it.
2. Click the No-Hands button, then **Start**.
3. The first time, a tab opens asking for camera access. Click **Allow camera**, then allow it in Chrome's prompt.
4. Sit as you normally would, look at the screen and click **Set neutral**.
5. Flick your head up or down. A small pill in the bottom-right corner of Instagram flashes ↓ or ↑ when a gesture is detected.

**Shortcut:** Option + Shift + H (Alt + Shift + H on Windows/Linux) turns tracking on and off without opening the popup. You can change it at `chrome://extensions/shortcuts`.

Click **Stop** (or use the shortcut) to turn the camera off. The camera is only on while tracking is on.

## Tuning

The popup shows a live meter. The needle is your head tilt compared to neutral; it turns green when you move fast enough. A flick fires when the needle reaches a shaded zone while green.

| Setting | Default | What it does |
| --- | --- | --- |
| Tilt needed | 10° | How far from neutral your head has to go. Raise it if it scrolls too easily. |
| Flick speed needed | 60°/s | How fast the tilt has to be. Raise it if slow nods trigger scrolls; lower it if flicks are missed. |
| Cooldown | 300 ms | Minimum time between two gestures. |
| Swap directions | off | Head down = next reel instead. |

Settings save automatically and apply immediately.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Nothing scrolls | Reload the Instagram tab (extensions only attach to pages loaded after install), and make sure that tab is the one you're looking at. |
| Popup says "No face in view" | Check that your face is lit and in frame, and that no other app (Zoom, FaceTime, Photo Booth) is using the camera. |
| Camera never starts on a Mac | System Settings → Privacy & Security → Camera: turn on Google Chrome, then quit and reopen Chrome. |
| Camera was blocked by mistake | Click Start again and use the tab that opens. If Chrome doesn't ask, open the extension's details in `chrome://extensions` → Site settings → set Camera to Allow. |
| Scrolls in the wrong direction | Turn on **Swap directions**. |
| Too sensitive, or misses flicks | Adjust the sliders while watching the meter, and click **Set neutral** again after changing how you sit. |

## Update

- **ZIP:** download the new ZIP, replace the old folder with it (same location), then click the reload icon on the extension's card in `chrome://extensions`.
- **git:** run `git pull` in the folder, then click the reload icon.

## Uninstall

Click **Remove** on the extension's card in `chrome://extensions`, then delete the folder.

## How it works

| File | Role |
| --- | --- |
| `offscreen.js` | Hidden page that owns the webcam, runs MediaPipe Face Landmarker on each frame and turns head pitch into gestures |
| `lib/pitch.js` | Head pitch from the forehead and chin landmarks |
| `lib/gesture.js` | Flick detector: adaptive neutral position, angle and speed thresholds, cooldown, and ignoring the movement back to neutral |
| `lib/settings.js` | Settings stored in IndexedDB |
| `background.js` | Starts and stops the camera page and forwards gestures to the Instagram tab you're looking at |
| `content.js` | On instagram.com: scrolls to the next or previous video and shows the on-screen indicator |
| `popup.*` | Start/stop, calibration, live meter and settings |
| `permission.*` | One-time camera permission page (hidden pages can't show Chrome's prompt) |
| `vendor/mediapipe/` | MediaPipe Tasks Vision 1.3.0 and its face model, bundled because Chrome extensions may not load code from the web |

Instagram changes its page layout from time to time. If scrolling stops working one day, `content.js` is where the next reel is found.

## Development

Requires Node.js 18 or newer, only for the tests and tooling (the extension itself has no build step).

```bash
npm test          # unit tests for the flick detector
npm run vendor    # re-download the bundled MediaPipe files
```

After editing any file, click the reload icon on the extension's card in `chrome://extensions`, then reload the Instagram tab.

## License

[MIT](LICENSE). The bundled MediaPipe files in `vendor/mediapipe/` are © Google LLC under the [Apache License 2.0](vendor/mediapipe/LICENSE).

No-Hands is not affiliated with or endorsed by Instagram or Meta.
