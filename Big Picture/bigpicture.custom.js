// Big Picture's side menu, Quick Access panel and toasts (and the same views inside the in-game overlay) are
// browser views that Millennium never injects into. They can still be reached from this window by name,
// so copy the theme's stylesheets, and the color and slider variables the settings page sets, into every one that exists.
(function () {
  const PREFIXES = ["MainMenu_uid", "QuickAccess_uid", "notificationtoasts_uid"];
  const SHARED = /\/(tokens|widgets|bigpicture-popups)\.css|\/settings\//;
  const CHECK_MS = 150;     // how often to look for a new window: one lookup per name, almost free
  const REFRESH_MS = 2000;  // how often to pick up changed settings in windows that already have the theme
  // Only used if the direct lookup below finds nothing: guess the number, a few names at a time so it never causes a stutter
  const MAX_UID = 600;
  const GUESS_AFTER_MS = 15000;
  const GUESSES_PER_CHECK = 12;
  const started = Date.now();
  let guess = 0;
  let lastRefresh = 0;
  const known = new Set(); // window names found by guessing

  function themeLinks() {
    return [...document.querySelectorAll('link[rel="stylesheet"]')].filter((l) => l.href.includes("millennium") && SHARED.test(l.href) && l.dataset.vfCopy === undefined) /* not Core/fast-selectors.js's copies */;
  }

  // the accent colors and sliders are <style> blocks Millennium adds to the window it injects
  function variableStyles() {
    return [...document.querySelectorAll("style")].filter((s) => s.id === "RootColors" || s.id.startsWith("millennium-slider-"));
  }

  // Steam names these windows after the browser id of the window that owns them, which is this one
  function directNames() {
    let id;
    try { id = window.SteamClient?.Browser?.GetBrowserID?.(); } catch (e) {}
    return id === undefined || id === null ? [] : PREFIXES.map((p) => p + id);
  }

  function guessNames() {
    for (let i = 0; i < GUESSES_PER_CHECK; i++) {
      const name = PREFIXES[guess % PREFIXES.length] + Math.floor(guess / PREFIXES.length);
      guess = (guess + 1) % (PREFIXES.length * (MAX_UID + 1));
      if (!known.has(name) && window.open("", name)) known.add(name); // null when no such window exists
    }
  }

  // Power menu rows: red on hover for the ones Steam shows red (data-vf-red), and the first row of each later group gets a gold divider line (data-vf-divtop)
  const RED = /^(Turn Off System|Restart System|Sign Out|Exit Steam)$/;
  const DIVTOP = /^(Change Account|Minimize Steam|Cancel)$/;
  function watchMenu(win) {
    if (win.__vfMenuWatch || !win.document?.body) return;
    win.__vfMenuWatch = true;
    const tag = () => win.document.querySelectorAll(".contextMenuItem").forEach((it) => {
      const t = it.textContent.trim();
      if (RED.test(t)) it.setAttribute("data-vf-red", "");
      if (DIVTOP.test(t)) it.setAttribute("data-vf-divtop", "");
    });
    new win.MutationObserver(tag).observe(win.document.body, { childList: true, subtree: true });
    tag();
  }

  // Slide-in of the two menus. Steam opens them while their window is still hidden, and Chrome finishes a transition started in a
  // hidden window in one step: the content jumped into place. So the slide starts here, when the window really shows, together
  // with the glass behind it (a layer in this window, see .mV0XPo884B8- in bigpicture.custom.css). Closing is plain CSS.
  const SLIDES = [
    { panel: ".cTzdmBsj0u8-.Panel", open: "Hba2RJde8ao-", glass: ".mV0XPo884B8-", from: "translateX(-240px)" }, // Steam menu
    { panel: ".nYSRqsISvko-", open: "K5gxAOC-Crk-", glass: ".vAH3wKorak0-", from: "translateX(348px)" },       // Quick Access
  ];
  const SLIDE = { duration: 420, easing: "cubic-bezier(.22,.7,.3,1)", fill: "backwards" };
  function watchSlide(win) {
    if (win.__vfSlide || !win.document) return;
    win.__vfSlide = true;
    win.document.addEventListener("visibilitychange", () => {
      if (win.document.visibilityState !== "visible") return;
      for (const s of SLIDES) {
        const panel = win.document.querySelector(s.panel);
        if (!panel || !panel.classList.contains(s.open)) continue;
        const glass = document.querySelector(s.glass);
        const frames = [{ transform: s.from }, { transform: "none" }];
        const runs = [panel.animate(frames, SLIDE)];
        if (glass) runs.push(glass.animate(frames, { ...SLIDE, pseudoElement: "::before" }));
        for (const a of runs) { a.pause(); a.currentTime = 0; }
        win.requestAnimationFrame(() => win.requestAnimationFrame(() => runs.forEach((a) => a.play()))); // the first frames after showing are the slow ones
      }
    });
  }

  function inject(win) {
    const head = win.document?.head;
    if (!head) return;
    watchMenu(win);
    watchSlide(win);
    const have = new Set([...head.querySelectorAll("link[data-vf]")].map((l) => l.href));
    for (const link of themeLinks()) {
      if (have.has(link.href)) continue;
      const copy = win.document.createElement("link");
      copy.rel = "stylesheet";
      copy.href = link.href;
      copy.dataset.vf = "1";
      // a reloaded sheet has a new ?query: drop the older copies once this one is in, or they pile up and slow every menu opening
      const path = link.href.split("?")[0];
      copy.onload = () => head.querySelectorAll("link[data-vf]").forEach((l) => { if (l !== copy && l.href.split("?")[0] === path && l.compareDocumentPosition(copy) & 4) l.remove(); });
      head.appendChild(copy);
    }
    // these change when the user edits a setting, so existing copies are refreshed too
    for (const style of variableStyles()) {
      const id = "vf-copy-" + style.id;
      let copy = win.document.getElementById(id);
      if (!copy) {
        copy = win.document.createElement("style");
        copy.id = id;
        head.appendChild(copy);
      }
      if (copy.textContent !== style.textContent) copy.textContent = style.textContent;
    }
  }

  let foundDirect = false;
  function tick() {
    const refresh = Date.now() - lastRefresh > REFRESH_MS;
    if (refresh) lastRefresh = Date.now();
    if (!foundDirect && Date.now() - started > GUESS_AFTER_MS) guessNames();
    const direct = directNames();
    for (const name of new Set([...direct, ...known])) {
      try {
        const win = window.open("", name);
        if (!win) { known.delete(name); continue; }
        if (direct.includes(name)) foundDirect = true;
        if (refresh || !win.document?.head?.querySelector("link[data-vf]")) inject(win);
      } catch (e) {
        known.delete(name);
      }
    }
  }

  setInterval(tick, CHECK_MS);
  tick();
})();


// tiles that show a caption bar below the art get data-vf-sub (the CSS used :has(), which made controller navigation lag).
// An attribute, not a class: Steam rewrites the class list when the controller focuses a tile, which dropped the class
(function () {
  let queued = false;
  function tag() {
    queued = false;
    document.querySelectorAll(".LibraryItemBoxSubscript").forEach((s) => {
      const box = s.parentElement;
      if (box && !box.hasAttribute("data-vf-sub")) box.setAttribute("data-vf-sub", "");
    });
    // a tile reused for a game without a caption bar
    document.querySelectorAll("[data-vf-sub]").forEach((box) => { if (!box.querySelector(":scope > .LibraryItemBoxSubscript")) box.removeAttribute("data-vf-sub"); });
  }
  function start() {
    if (!document.body) return setTimeout(start, 300);
    new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(tag); } }).observe(document.body, { childList: true, subtree: true });
    tag();
  }
  start();
})();

// Power menu (it lives in this window): rows Steam shows red are tagged so the CSS can make them red on hover/focus
(function () {
  const RED = /^(Turn Off System|Restart System|Sign Out|Exit Steam)$/;
  let queued = false;
  function tag() {
    queued = false;
    document.querySelectorAll(".contextMenuItem:not([data-vf-red])").forEach((it) => { if (RED.test(it.textContent.trim())) it.setAttribute("data-vf-red", ""); });
    // group separators: Steam's flex layout squeezes them to 2px and its stylesheet wins, so the gold line is set inline
    document.querySelectorAll(".BasicUIContextMenu .kn3J3BWkqGc-:not([data-vf-sep])").forEach((sp) => {
      sp.setAttribute("data-vf-sep", "");
      sp.style.cssText = "flex:none!important;height:6px!important;min-height:6px!important;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--vf-accent) 65%,transparent) 15%,color-mix(in srgb,var(--vf-accent) 65%,transparent) 85%,transparent) center/100% 1px no-repeat!important";
    });
  }
  function start() {
    if (!document.body) return setTimeout(start, 300);
    new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(tag); } }).observe(document.body, { childList: true, subtree: true });
    tag();
  }
  start();
})();

// Home page: the page and the list under the What's New / Friends / Recommended tabs scroll separately, and Chrome keeps one mouse wheel
// scroll on whichever it started on, so it stopped dead at the tabs until you paused. The wheel now moves both as one long page:
// down = page first, then the list; up = list first, then the page. Controller, keyboard and touch scrolling are untouched.
(function () {
  if (window.__vfHomeWheel) return;
  window.__vfHomeWheel = true;
  const EASE_MS = 55; // how quickly the scroll catches up with the wheel
  const room = (e) => e.scrollHeight - e.clientHeight;
  const go = (e, top) => e.scrollTo({ top, behavior: "instant" });

  // the tab that is on screen (the others can stay in the page while tabs slide)
  function listIn(page) {
    for (const l of page.querySelectorAll('[class*="TabContentsScroll"]')) {
      const r = l.getBoundingClientRect();
      if (r.width && r.left > -r.width / 2 && r.left < r.width / 2) return l;
    }
    return null;
  }

  function join(page) {
    let left = 0, frame = 0, last = 0, list = null, p = 0, l = 0;
    function step(now) {
      frame = 0;
      if (!list.isConnected) { left = 0; return; }
      // moved by something else meanwhile (posts loading in, controller, key): carry on from there
      if (Math.abs(page.scrollTop - p) > 2) p = page.scrollTop;
      if (Math.abs(list.scrollTop - l) > 2) l = list.scrollTop;
      const dt = Math.min(50, Math.max(1, now - last));
      last = now;
      let d = Math.abs(left) < 1 ? left : left * (1 - Math.exp(-dt / EASE_MS));
      left -= d;
      const oldP = p, oldL = l;
      if (d > 0) { p = Math.min(Math.max(p, room(page)), p + d); d -= p - oldP; l = Math.min(Math.max(l, room(list)), l + d); }
      else { l = Math.max(0, l + d); d -= l - oldL; p = Math.max(0, p + d); }
      if (p === oldP && l === oldL) { left = 0; return; } // reached the very top or bottom
      if (p !== oldP) go(page, p);
      if (l !== oldL) go(list, l);
      if (left) frame = requestAnimationFrame(step);
    }
    page.addEventListener("wheel", (e) => {
      if (e.defaultPrevented || !e.cancelable || e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const now = listIn(page);
      if (!now) return;
      e.preventDefault();
      if (now !== list || !frame) { list = now; left = 0; p = page.scrollTop; l = list.scrollTop; }
      const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? page.clientHeight : 1);
      if (left * dy < 0) left = 0; // turned around: answer at once
      left += dy;
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
    }, { passive: false });
  }

  // only pages that really have a scrolling list inside a scrolling page get the listener, so every other page scrolls natively
  const joined = new WeakSet();
  let looked = 0;
  function look() {
    if (performance.now() - looked < 200) return;
    looked = performance.now();
    document.querySelectorAll('[class*="TabContentsScroll"]').forEach((l) => {
      for (let e = l.parentElement; e && e !== document.body; e = e.parentElement) {
        if (joined.has(e)) return;
        if (room(e) > 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) { joined.add(e); join(e); return; }
      }
    });
  }
  for (const type of ["mouseover", "mousemove"]) document.addEventListener(type, look, { capture: true, passive: true });
})();
