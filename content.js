// Runs on instagram.com: moves to the next or previous reel when a gesture
// arrives, and shows a small indicator while head tracking is on.

(() => {
  if (window.__noHandsLoaded) return;
  window.__noHandsLoaded = true;

  // ---------- Navigation ----------

  function visibleVideos() {
    return [...document.querySelectorAll('video')]
      .map((video) => ({ video, rect: video.getBoundingClientRect() }))
      .filter(({ rect }) => rect.width > 50 && rect.height > 50);
  }

  function currentVideo(videos) {
    const middle = window.innerHeight / 2;
    let best = null;
    for (const item of videos) {
      const distance = Math.abs(item.rect.top + item.rect.height / 2 - middle);
      if (!best || distance < best.distance) best = { ...item, distance };
    }
    return best;
  }

  function scrollableAncestor(el) {
    for (let node = el?.parentElement; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 10) return node;
    }
    return null;
  }

  function navigate(action) {
    const step = action === 'next' ? 1 : -1;
    const videos = visibleVideos();
    const current = currentVideo(videos);

    if (current) {
      // Jump to the nearest video above or below the one in the middle of the screen.
      const candidates = videos
        .filter(({ rect }) => (step > 0 ? rect.top > current.rect.top + 20 : rect.top < current.rect.top - 20))
        .sort((a, b) => (a.rect.top - b.rect.top) * step);
      if (candidates.length) {
        candidates[0].video.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      // The next reel may not be in the page yet: scroll its container by one screen.
      const scroller = scrollableAncestor(current.video);
      if (scroller) {
        scroller.scrollBy({ top: step * scroller.clientHeight, behavior: 'smooth' });
        return;
      }
    }
    window.scrollBy({ top: step * window.innerHeight, behavior: 'smooth' });
  }

  // ---------- Indicator ----------

  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;pointer-events:none;display:none;';
  const shadow = host.attachShadow({ mode: 'closed' });
  shadow.innerHTML = `
    <style>
      .pill { font: 600 13px -apple-system, BlinkMacSystemFont, sans-serif; color: #fff;
              background: rgba(0,0,0,.65); border-radius: 999px; padding: 6px 12px;
              display: flex; align-items: center; gap: 8px; transition: transform .15s; }
      .dot { width: 8px; height: 8px; border-radius: 50%; background: #2ecc71; }
      .arrow { min-width: 1em; text-align: center; }
      .flash { transform: scale(1.15); background: rgba(46,204,113,.85); }
    </style>
    <div class="pill"><span class="dot"></span><span class="label">No-Hands</span><span class="arrow"></span></div>`;
  const pill = shadow.querySelector('.pill');
  const arrow = shadow.querySelector('.arrow');
  let flashTimer = null;

  function mountIndicator() {
    if (!host.isConnected) document.documentElement.appendChild(host);
  }

  function setRunning(running) {
    mountIndicator();
    host.style.display = running ? 'block' : 'none';
  }

  function flash(action) {
    arrow.textContent = action === 'next' ? '↓' : '↑';
    pill.classList.add('flash');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      pill.classList.remove('flash');
      arrow.textContent = '';
    }, 500);
  }

  // ---------- Messages ----------

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'navigate') {
      navigate(msg.action);
      flash(msg.action);
    } else if (msg?.type === 'state') {
      setRunning(msg.running);
    }
  });

  chrome.runtime
    .sendMessage({ type: 'get-state' })
    .then((state) => setRunning(!!state?.running))
    .catch(() => {});
})();
