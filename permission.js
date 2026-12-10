// Visible page that asks for the camera once. The hidden camera page cannot
// show Chrome's permission prompt, but it shares this page's permission.

const status = document.getElementById('status');

document.getElementById('allow').addEventListener('click', async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    stream.getTracks().forEach((track) => track.stop());
    status.textContent = 'Camera allowed. Starting head tracking…';
    const result = await chrome.runtime.sendMessage({ type: 'start' });
    if (result?.ok) {
      status.textContent = 'Head tracking is on. You can close this tab.';
      setTimeout(() => window.close(), 1200);
    } else {
      status.textContent = `Camera allowed, but tracking did not start: ${result?.message || result?.error}`;
    }
  } catch (err) {
    status.textContent =
      err.name === 'NotAllowedError'
        ? 'Camera access was blocked. Click the camera icon in the address bar to allow it, then try again.'
        : `Could not open the camera: ${err.message}`;
  }
});
