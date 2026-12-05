// Auto-update for Home Screen web apps. Same file in every Treyblade site - copy it, don't edit per site.
// iPhone Home Screen apps keep the old page in memory for days and can open from a saved copy,
// so this checks the live index.html and refreshes when it changed:
//  - app opened from an old saved copy -> refreshes right away
//  - app comes back after 10+ minutes in the background -> refreshes right away
//  - update found while you're using it -> small "New version ready" bar, tap to update (never interrupts a game)
(function () {
  if (window.__autoUpdate) return; window.__autoUpdate = 1;
  if (!/^https?:$/.test(location.protocol)) return;
  if (/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname) && !/[?&]autest\b/.test(location.search)) return;
  const KEY = 'autoupdate:' + location.pathname, RKEY = KEY + ':reloaded';
  const LONG = 10 * 60 * 1000, EVERY = 15 * 60 * 1000;
  let running = null, hiddenAt = 0, busy = false, bar = null;

  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + '.' + s.length; };
  const latest = () => fetch(location.pathname, { cache: 'no-store', credentials: 'same-origin' })
    .then(r => (r.ok ? r.text() : null)).then(t => (t ? hash(t) : null)).catch(() => null);

  async function apply() {
    if (busy) return; busy = true;
    try { sessionStorage.setItem(RKEY, String(Date.now())); } catch (e) {}
    // refresh the browser's saved copies of this page's files so the reload gets the new ones
    const files = [...document.querySelectorAll('script[src],link[rel=stylesheet][href],link[rel=manifest][href]')]
      .map(el => el.src || el.href).filter(u => u && u.startsWith(location.origin));
    await Promise.all(files.map(u => fetch(u, { cache: 'reload' }).catch(() => {})));
    try {
      if (navigator.serviceWorker) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r => r.update().catch(() => {})));
      }
    } catch (e) {}
    location.reload();
  }

  function showBar() {
    if (bar || busy) return;
    bar = document.createElement('div');
    bar.setAttribute('role', 'status');
    bar.style.cssText = 'position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483647;' +
      'display:flex;align-items:center;gap:12px;padding:9px 10px 9px 14px;background:#141a23;color:#eef1f5;border:1px solid #f6c31c;' +
      'box-shadow:0 6px 20px #000a;font:600 14px/1.2 system-ui,-apple-system,sans-serif;max-width:92vw;';
    const msg = document.createElement('span'); msg.textContent = 'New version ready';
    const go = document.createElement('button'); go.textContent = 'UPDATE';
    go.style.cssText = 'background:#f6c31c;color:#0c1016;border:0;padding:7px 12px;font:800 13px system-ui,-apple-system,sans-serif;letter-spacing:.5px;cursor:pointer;';
    const x = document.createElement('button'); x.textContent = 'Later'; x.setAttribute('aria-label', 'Dismiss');
    x.style.cssText = 'background:none;color:#9aa6b5;border:0;padding:7px 4px;font:600 13px system-ui,-apple-system,sans-serif;cursor:pointer;';
    go.onclick = () => { go.textContent = 'UPDATING'; apply(); };
    x.onclick = () => { bar.remove(); bar = null; };
    bar.append(msg, go, x);
    document.body.appendChild(bar);
  }

  async function check(auto) {
    if (busy) return;
    const h = await latest(); if (!h) return;
    if (running === null) {
      let prev = null, just = false;
      try { prev = localStorage.getItem(KEY); just = +sessionStorage.getItem(RKEY) > Date.now() - 60000; localStorage.setItem(KEY, h); } catch (e) {}
      running = h;
      if (prev && prev !== h && !just) apply(); // opened an old saved copy
      return;
    }
    if (h === running) return;
    if (auto) apply(); else showBar();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    check(hiddenAt && Date.now() - hiddenAt > LONG);
  });
  window.addEventListener('pageshow', e => { if (e.persisted) check(true); });
  setInterval(() => { if (!document.hidden) check(false); }, EVERY);
  if (document.readyState === 'complete') check(true); else window.addEventListener('load', () => check(true));
})();
