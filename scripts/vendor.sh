#!/bin/sh
# Re-downloads the bundled MediaPipe files (only needed to upgrade them).
# Chrome extensions may not load code from the web, so these live in vendor/.
set -e
VERSION="${1:-1.3.0}"
cd "$(dirname "$0")/.."
TMP="$(mktemp -d)"
(cd "$TMP" && npm pack "@mediapipe/tasks-vision@$VERSION" >/dev/null && tar xzf mediapipe-tasks-vision-*.tgz)
mkdir -p vendor/mediapipe/wasm vendor/mediapipe/models
cp "$TMP/package/vision_bundle.mjs" "$TMP/package/LICENSE" vendor/mediapipe/
cp "$TMP/package/wasm/vision_wasm_internal.js" "$TMP/package/wasm/vision_wasm_internal.wasm" vendor/mediapipe/wasm/
curl -fsSL -o vendor/mediapipe/models/face_landmarker.task \
  https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
rm -rf "$TMP"
echo "Vendored @mediapipe/tasks-vision $VERSION"
