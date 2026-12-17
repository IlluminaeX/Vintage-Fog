// Steam gives a few library elements no stable class name. This tags them so the CSS can find them
// without :has() selectors, which are slow to evaluate on a page this size:
//   (the left game list is found with plain CSS, no tag needed)
//   .vf-filters  the filter popup
//   .vf-glass    big panels Steam paints flat grey (home shelves, game page panels)
// Tagging waits until the page has been quiet for a moment, so it never runs while you scroll.
(function () {
  const QUIET_MS = 120;
  const MAX_WAIT_MS = 400;
  let firstChange = 0;
  const GREY_GRADIENT = "radial-gradient(100% 80% at 64% 95%";
  let timer = null;

  function isFlatGrey(style) {
    const m = style.backgroundColor.match(/[\d.]+/g);
    if (!m) return false;
    const [r, g, b] = m.map(Number);
    const alpha = m[3] === undefined ? 1 : Number(m[3]);
    return alpha > 0.5 && Math.max(r, g, b) < 90 && Math.max(r, g, b) - Math.min(r, g, b) < 24;
  }

  function tagPanels() {
    document.querySelectorAll(".LibraryHome *, .AppDetailsMain *").forEach((el) => {
      if (el.classList.contains("vf-glass")) return;
      const box = el.getBoundingClientRect();
      if (box.width < 400 || box.height < 60) return;
      const style = getComputedStyle(el);
      if (style.backgroundImage.includes(GREY_GRADIENT) || (isFlatGrey(style) && !el.matches(".TopBar, .BottomBar"))) {
        el.classList.add("vf-glass");
      }
    });
  }

  // Tagging waits for the page to settle, so a game page opened up first showed Steam's grey panels for a moment.
  // Most of those panels get their grey gradient from a handful of Steam CSS rules, so those rules' selectors are copied
  // into a stylesheet that gives them the .vf-glass look straight away; the tagging above stays for the rest.
  // The look comes from the same CSS variables as .vf-glass (libraryroot.custom.css), so it is only defined in one place.
  // The links bar under the play bar uses the same gradient but was never a glass panel (too short to be tagged), so it is left out.
  function glassFromSteamRules() {
    if (document.getElementById("vf-glass-instant")) return true;
    const selectors = new Set();
    const walk = (rules) => {
      for (const r of rules) {
        if (r.cssRules && !r.selectorText) { walk(r.cssRules); continue; }
        if (!r.style || !r.selectorText) continue;
        if ((r.style.backgroundImage || "").includes(GREY_GRADIENT)) {
          r.selectorText.split(",").forEach((s) => { if (!s.includes(".vf-")) selectors.add(s.trim()); });
        }
      }
    };
    for (const sheet of document.styleSheets) {
      try { walk(sheet.cssRules); } catch (e) { /* a sheet from another origin can't be read */ }
    }
    if (!selectors.size) return false;
    const look = "background-image: var(--vf-glass-panel-image) !important; background-color: var(--vf-glass-panel-color) !important; border-radius: var(--vf-radius); box-shadow: inset 0 0 0 1px var(--vf-border);";
    const style = document.createElement("style");
    style.id = "vf-glass-instant";
    style.textContent = `:is(.LibraryHome, .AppDetailsMain) :is(${[...selectors].join(", ")}):not(.AppDetailsSectionContainer:not(.AppDetailsSectionHasLabel)) { ${look} }`;
    document.head.appendChild(style);
    return true;
  }

  function tagStructure() {
    const sidebar = document.querySelector(".CollectionsButton")?.closest(".Container");
    sidebar?.classList.add("vf-sidebar");
    // the popup is the absolutely positioned wrapper; the Filters inside the Home bar must stay untouched
    document.querySelectorAll(".Filters").forEach((f) => {
      const wrapper = f.parentElement?.parentElement;
      if (wrapper && getComputedStyle(wrapper).position === "absolute") wrapper.classList.add("vf-filters");
    });
    // Steam gives "Space Required" (games not installed) the same LastPlayed class as Last Played; the CSS draws a
    // calendar for Last Played and a drive for the one marked here
    document.querySelectorAll(".GameStat.LastPlayed").forEach((g) => {
      const space = /^space required/i.test(g.textContent.trim());
      if (g.hasAttribute("data-vf-space") !== space) g.toggleAttribute("data-vf-space", space);
    });
  }


  function run() {
    timer = null;
    firstChange = 0;
    tagStructure();
    tagPanels();
  }

  function schedule() {
    // wait for a short pause, but never longer than MAX_WAIT_MS so a busy page still gets tagged
    const now = Date.now();
    if (!firstChange) firstChange = now;
    clearTimeout(timer);
    timer = setTimeout(run, Math.max(0, Math.min(QUIET_MS, firstChange + MAX_WAIT_MS - now)));
  }

  function start() {
    if (!document.body) return setTimeout(start, 300);
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    // Steam's stylesheets may still be loading; keep trying for a while
    (function instantGlass(tries) {
      let ok = false;
      try { ok = glassFromSteamRules(); } catch (e) { ok = false; }
      if (!ok && tries > 0) setTimeout(() => instantGlass(tries - 1), 500);
    })(20);
    run();
  }

  start();
})();

// Long game names in the left list: while a row is hovered, a name that doesn't fit scrolls to its end and back.
// The CSS does the scrolling; this measures how far it has to go. A data attribute is used because React rewrites class names.
(function () {
  let current = null;

  function stop() {
    if (!current) return;
    current.removeAttribute("data-vf-marquee");
    current.style.removeProperty("--vf-marquee-shift");
    current.style.removeProperty("--vf-marquee-time");
    current = null;
  }

  document.addEventListener("mouseover", (e) => {
    const row = e.target.closest && e.target.closest(".LeftListSizableContainer .GameListEntryContainer");
    // rows with status text wrap name and status in .GameListEntryLabels; plain rows have only a text span
    const labels = row && (row.querySelector(".GameListEntryLabels") || row.querySelector(":scope > span"));
    if (labels === current) return;
    stop();
    if (!labels) return;
    // let the parts take their full width first, then see how much is hidden
    labels.setAttribute("data-vf-marquee", "");
    const hidden = labels.scrollWidth - labels.clientWidth;
    if (hidden <= 2) return labels.removeAttribute("data-vf-marquee");
    current = labels;
    labels.style.setProperty("--vf-marquee-shift", `-${hidden + 14}px`);
    labels.style.setProperty("--vf-marquee-time", `${Math.max(2.5, (hidden + 14) / 35)}s`);
  }, { passive: true });
})();

// Achievements panel in the library: same as the community achievements pages (see webkit.js).
// Steam's "Show Global Stats" switch becomes "Hide Global Stats", drawn mirrored by the CSS:
// Steam's "off" (its default, stats hidden) looks on, and Steam's "on" (stats shown) looks off.
// Steam's own setting is left alone, and it is switched on once when the panel opens, so global stats are shown by default (the Hide switch starts off).
(function () {
  function update() {
    document.querySelectorAll('[role="switch"]').forEach((sw) => {
      const label = sw.previousElementSibling;
      if (!label || !/^(Show|Hide) Global Stats$/.test(label.textContent.trim())) return;
      // a data attribute, because React rewrites the class list
      if (!sw.hasAttribute("data-vf-hide-switch")) sw.setAttribute("data-vf-hide-switch", "");
      // the row of switches, filters and search is tagged too, so the CSS can nudge it without a :has() (which made scrolling stutter)
      let row = sw.parentElement;
      for (let i = 0; i < 5 && row && !row.querySelector("input"); i++) row = row.parentElement;
      if (row && !row.hasAttribute("data-vf-ach-toolbar")) row.setAttribute("data-vf-ach-toolbar", "");
      if (label.textContent !== "Hide Global Stats") label.textContent = "Hide Global Stats";
      // the switch starts "off" (global stats shown): Steam's own switch is "on" for that, so it is turned on once when it appears
      if (!sw.__vfDefaulted) { sw.__vfDefaulted = true; if (sw.getAttribute("aria-checked") === "false") sw.click(); }
    });
  }

  function start() {
    if (!document.body) return setTimeout(start, 300);
    // run straight away (before the next paint) so the switch never shows unmirrored first
    new MutationObserver(update).observe(document.body, { childList: true, subtree: true });
    update();
  }
  start();
})();


// Back-to-top button at the bottom of the game list: Steam jumps straight to the top. The press is taken over and the list
// scrolls up quickly instead: it sets off at full speed and glides into the top. From far down it first skips to a little
// over a screen away, because the list has to draw every row it passes and hundreds of them in a few frames would stutter.
// The button hides on arrival the same way it does when you scroll up yourself. With reduced motion on in Windows,
// Steam's jump is kept.
(function () {
  const MAX_TRAVEL = 1400;
  let run = 0;
  document.addEventListener("click", (e) => {
    const button = e.target.closest && e.target.closest(".LeftListSizableContainer .ScrollToTop");
    if (!button || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const list = document.querySelector(".LeftListSizableContainer .ReactVirtualized__Grid");
    if (!list) return;
    e.stopPropagation();
    e.preventDefault();
    if (list.scrollTop <= 0) return;
    const from = Math.min(list.scrollTop, MAX_TRAVEL);
    list.scrollTop = from;
    const time = 180 + from / 8; // 1400px takes about 0.36s
    const start = performance.now();
    const id = ++run;
    const ease = (t) => 1 - Math.pow(1 - t, 4);
    (function step(now) {
      if (id !== run) return; // pressed again: the newer scroll takes over
      const t = Math.min(1, (now - start) / time);
      list.scrollTop = Math.round(from * (1 - ease(t)));
      if (t < 1) requestAnimationFrame(step);
    })(start);
  }, true);
  // scrolling yourself during the animation stops it
  document.addEventListener("wheel", (e) => { if (e.target.closest && e.target.closest(".LeftListSizableContainer")) run++; }, { capture: true, passive: true });
})();

// Game logos: a game's name is swapped for its logo in two places:
//   Game Card  the title bar of the card that opens when you hover a game on the home shelves (only seen on hover)
//   Game List  every row of the left game list (always, no hover needed)
// The logo address comes from Steam's own library (appDetailsStore, reached through window.opener), so a custom logo you
// chose is used. Steam only has a game's artwork list once it has been asked for it (RequestAppDetails), so that is done
// first, for the rows on screen. A game with no logo keeps its name. The "Game logos" option switches each place on by
// setting --vf-game-logos-card / --vf-game-logos-list to 1 (Settings/Appearance/game-logos-*.css); Game Card is on by
// default, Game List off.
(function () {
  try {
    const root = document.documentElement;
    const on = (name) => getComputedStyle(root).getPropertyValue(name).trim() === "1";
    // lets the CSS keep a card's name hidden until its logo is ready (or known not to exist), so the name never flashes first
    let cardOn = false;

    function appIdOf(el) {
      const key = Object.keys(el).find((k) => k.startsWith("__reactFiber"));
      for (let f = key && el[key], i = 0; f && i < 16; f = f.return, i++) {
        const p = f.memoizedProps;
        const id = p && (p.appid || (p.appOverview && p.appOverview.appid));
        if (id) return id;
      }
      return 0;
    }

    // every address Steam knows for the game's logo, best first (the local copy, then Steam's servers)
    const urlCache = new Map();
    async function logoUrls(appid) {
      if (urlCache.has(appid)) return urlCache.get(appid);
      let list = [];
      try {
        const o = window.opener;
        const ov = o.appStore.GetAppOverviewByAppID(appid);
        let g = o.appDetailsStore.GetLogoImages(ov);
        if (!(g && g.rgLogoImages && g.rgLogoImages.length)) {
          await Promise.race([o.appDetailsStore.RequestAppDetails(appid), new Promise((r) => setTimeout(r, 2500))]);
          g = o.appDetailsStore.GetLogoImages(ov);
        }
        list = ((g && g.rgLogoImages) || []).map((u) => (u.startsWith("/") ? "https://steamloopback.host" + u : u));
      } catch (e) { /* no logo */ }
      if (list.length) urlCache.set(appid, list); // an empty answer isn't kept: the data may simply not have arrived yet
      return list;
    }

    // Steam's logo files are wide canvases (often 640x360) with the actual artwork somewhere inside and empty margins around
    // it. Measure where the artwork is once per logo and crop to it with object-view-box, so every logo fills its space.
    const artBox = new Map();
    function loadLogo(urls, className, ready, failed) {
      const img = document.createElement("img");
      img.className = className;
      img.alt = "";
      img.crossOrigin = "anonymous";
      let n = 0;
      img.onload = () => {
        const url = urls[n];
        try {
          let b = artBox.get(url);
          if (!b) {
            const w = img.naturalWidth, h = img.naturalHeight;
            const c = document.createElement("canvas");
            c.width = w; c.height = h;
            const g = c.getContext("2d");
            g.drawImage(img, 0, 0);
            const d = g.getImageData(0, 0, w, h).data;
            let x0 = w, y0 = h, x1 = -1, y1 = -1;
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
              if (d[(y * w + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
            }
            b = x1 < 0 ? null : [w, h, x0, y0, x1, y1];
            artBox.set(url, b);
          }
          if (!b) { img.onerror(); return; } // a fully transparent picture: treat as no logo and try the next address
          img.style.objectViewBox = "inset(" + b[3] + "px " + (b[0] - b[4] - 1) + "px " + (b[1] - b[5] - 1) + "px " + b[2] + "px)";
        } catch (e) { /* reading the pixels was refused: show the whole picture */ }
        ready(img);
      };
      img.onerror = () => {
        if (++n < urls.length) img.src = urls[n];
        else { img.remove(); if (failed) failed(); }
      };
      img.src = urls[0];
      return img;
    }

    // ----- Game Card -----
    const pendingTitles = new WeakSet();
    async function swapCardTitle(title) {
      const box = title.parentElement;
      const done = () => box.setAttribute("data-vf-done", "");
      if (pendingTitles.has(title)) return;
      pendingTitles.add(title);
      const appid = appIdOf(title);
      title.dataset.vfLogo = String(appid);
      const urls = appid ? await logoUrls(appid) : [];
      if (!urls.length || !title.isConnected) return done();
      box.appendChild(loadLogo(urls, "vf-card-logo", () => { box.setAttribute("data-vf-has", ""); done(); }, done));
    }
    function checkCard() {
      if (!cardOn) return;
      document.querySelectorAll(".AppPortraitHover .AppTitle:not([data-vf-logo])").forEach(swapCardTitle);
    }
    function startCards() {
      cardOn = true;
      root.classList.add("vf-logos-card");
      // react the moment a hover card is added (before it is painted); the pointer events are a backup
      let queued = false;
      new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; checkCard(); });
      }).observe(document.body, { childList: true, subtree: true });
      // get ahead of the card: the moment the pointer is over a game, fetch and measure its logo, so it is ready when the card opens
      const warmed = new Set();
      document.addEventListener("pointerover", (e) => {
        const id = appIdOf(e.target);
        if (!id || warmed.has(id)) return;
        warmed.add(id);
        logoUrls(id).then((u) => { if (u.length) loadLogo(u, "vf-warm", () => {}, () => {}); });
      }, true);
      let last = 0;
      document.addEventListener("pointermove", () => {
        const now = performance.now();
        if (now - last > 120) { last = now; checkCard(); }
      }, true);
    }

    // ----- Game List (always on, no hover) -----
    const ROW = ".LeftListSizableContainer .GameListEntryContainer";
    async function syncRow(row) {
      const appid = appIdOf(row) || 0;
      if (row.dataset.vfLogoApp === String(appid)) return;
      // the list reuses rows for other games as you scroll: drop a stale logo first
      row.querySelectorAll(":scope > .vf-list-logo").forEach((n) => n.remove());
      row.removeAttribute("data-vf-has");
      row.dataset.vfLogoApp = String(appid);
      if (!appid) return;
      const urls = await logoUrls(appid);
      if (!urls.length || row.dataset.vfLogoApp !== String(appid)) return;
      row.appendChild(loadLogo(urls, "vf-list-logo", () => {
        if (row.dataset.vfLogoApp === String(appid)) row.setAttribute("data-vf-has", "");
      }));
    }
    let scanTimer = 0;
    function scanList() {
      scanTimer = 0;
      if (!on("--vf-game-logos-list")) return;
      document.querySelectorAll(ROW).forEach(syncRow);
    }
    function startList() {
      // rows appear, disappear and change game as the list scrolls or filters: re-check once things have been quiet for a moment
      new MutationObserver(() => { if (!scanTimer) scanTimer = requestAnimationFrame(scanList); }).observe(document.body, { childList: true, subtree: true });
      scanTimer = requestAnimationFrame(scanList); // the list may already be on screen when this runs
    }

    // Fetching a logo's address, the picture itself and its crop box takes a moment per game, which is what made names show
    // first. So the whole library is done ahead of time, a few games at a time, and by the time you scroll or hover the
    // answer is already in memory.
    async function prefetchAll() {
      let ids = [];
      try { ids = window.opener.collectionStore.allGamesCollection.allApps.map((a) => a.appid); } catch (e) { return; }
      let i = 0;
      const worker = async () => {
        while (i < ids.length) {
          const u = await logoUrls(ids[i++]);
          if (u.length && !artBox.has(u[0])) await new Promise((r) => loadLogo(u, "vf-warm", r, r));
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
    }

    // ----- Store page title (the store page asks for the logo; see webkit.js) -----
    // The store page can't reach the client's artwork, so it sends "vf-logo-req" through Steam's browser bridge and gets back
    // the logo's address and crop. Always listening: the page only asks when its own option is on.
    let storeTries = 0;
    function startStore() {
      let b;
      try { b = window.opener.MainWindowBrowserManager.m_browser; } catch (e) { /* not ready */ }
      if (!b || !b.on) { if (++storeTries < 30) setTimeout(startStore, 2000); return; }
      b.on("message", (name, json) => {
        if (name === "vf-shape-req") { // a web page asks whether buttons should be circular (the "Button shape" option)
          try { b.PostMessage("vf-shape-res", JSON.stringify({ circular: on("--vf-btn-circular"), blueThumbs: on("--vf-blue-thumbs"), hideFooter: on("--vf-hide-footer") })); } catch (e) { /* page gone */ }
          return;
        }
        if (name !== "vf-logo-req") return;
        let id = 0;
        try { id = Number(JSON.parse(json).appid); } catch (e) { return; }
        const reply = (src, view) => { try { b.PostMessage("vf-logo-res", JSON.stringify({ appid: id, src: src || "", view: view || "" })); } catch (e) { /* page gone */ } };
        if (!id || !on("--vf-store-logo")) return reply();
        logoUrls(id).then((urls) => {
          if (!urls.length) return reply();
          loadLogo(urls, "vf-warm", (img) => reply(img.currentSrc, img.style.objectViewBox), () => reply());
        });
      });
    }

    // the option's variable is applied with the theme's stylesheets, which can arrive just after this script: look once it has
    function start() {
      if (on("--vf-game-logos-card")) startCards();
      if (on("--vf-game-logos-list")) startList();
      if (on("--vf-game-logos-card") || on("--vf-game-logos-list")) prefetchAll();
      startStore();
    }
    if (document.readyState === "complete") setTimeout(start, 800);
    else addEventListener("load", () => setTimeout(start, 800), { once: true });
  } catch (e) { /* the theme works without it */ }
})();
