// Service worker: starts and stops the hidden camera page and forwards
// detected gestures to the Instagram tab you are looking at.

const OFFSCREEN_URL = 'offscreen.html';
const INSTAGRAM = /^https:\/\/(www\.)?instagram\.com\//;

async function isRunning() {
  const contexts = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  return contexts.length > 0;
}

async function sendToOffscreen(message) {
  // The page may still be loading its scripts right after creation.
  for (let attempt = 0; attempt < 20; attempt++) {
    try {
      return await chrome.runtime.sendMessage({ target: 'offscreen', ...message });
    } catch (err) {
      // Other extension pages (like the popup) may answer "no listener" first.
      const text = String(err?.message);
      if (!text.includes('Receiving end does not exist') && !text.includes('message port closed')) throw err;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw new Error('Camera page did not respond');
}

let starting = null;

async function start() {
  if (starting) return starting;
  starting = (async () => {
    if (!(await isRunning())) {
      await chrome.offscreen.createDocument({
        url: OFFSCREEN_URL,
        reasons: ['USER_MEDIA'],
        justification: 'Reads the webcam to detect head-tilt gestures.',
      });
    }
    const result = await sendToOffscreen({ type: 'start' });
    if (!result?.ok) {
      await stop();
      if (result?.error === 'NotAllowedError') {
        // Hidden pages cannot show the camera prompt, so ask on a visible page.
        await chrome.tabs.create({ url: 'permission.html' });
      }
      return result;
    }
    await updateIndicators(true);
    return result;
  })();
  try {
    return await starting;
  } finally {
    starting = null;
  }
}

async function stop() {
  if (await isRunning()) await chrome.offscreen.closeDocument();
  await updateIndicators(false);
  return { ok: true };
}

async function updateIndicators(running) {
  await chrome.action.setBadgeText({ text: running ? 'ON' : '' });
  await chrome.action.setBadgeBackgroundColor({ color: '#1a7f37' });
  const tabs = await chrome.tabs.query({ url: ['https://www.instagram.com/*', 'https://instagram.com/*'] });
  for (const tab of tabs) {
    chrome.tabs.sendMessage(tab.id, { type: 'state', running }).catch(() => {});
  }
}

// The Instagram tab to control: the active tab of the focused window if it is
// Instagram, otherwise any Instagram tab that is active in its window.
async function targetTab() {
  const [focused] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (focused && INSTAGRAM.test(focused.url || '')) return focused;
  const visible = await chrome.tabs.query({ active: true, url: ['https://www.instagram.com/*', 'https://instagram.com/*'] });
  return visible[0] || null;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.target === 'offscreen') return; // meant for the camera page

  if (msg?.source === 'offscreen' && msg.type === 'gesture') {
    targetTab().then((tab) => {
      if (tab) chrome.tabs.sendMessage(tab.id, { type: 'navigate', action: msg.action, head: msg.head }).catch(() => {});
    });
    return;
  }

  switch (msg?.type) {
    case 'start':
      start().then(sendResponse, (err) => sendResponse({ ok: false, error: 'Error', message: err.message }));
      return true;
    case 'stop':
      stop().then(sendResponse);
      return true;
    case 'get-state':
      isRunning().then((running) => sendResponse({ running }));
      return true;
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'toggle-tracking') {
    if (await isRunning()) await stop();
    else await start();
  }
});

// Clear a stale badge after the browser restarts (the camera page is gone).
chrome.runtime.onStartup.addListener(() => updateIndicators(false));
