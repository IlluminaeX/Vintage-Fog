// Big Picture's side menu, Quick Access panel and toasts (and the same views inside the in-game overlay) are
// browser views that Millennium never injects into. They can still be reached from this window by name,
// so copy the theme's stylesheets, and the color and slider variables the settings page sets, into every one that exists.
(function () {
  const PREFIXES = ["MainMenu_uid", "QuickAccess_uid", "notificationtoasts_uid"];
  const SHARED = /\/(tokens|widgets|bigpicture-popups)\.css|\/settings\//;
  const MAX_UID = 600;
  const RESCAN_EVERY = 5; // ticks between full scans for new windows
  let ticks = 0;
  const known = new Set(); // window names found so far

  function themeLinks() {
    return [...document.querySelectorAll('link[rel="stylesheet"]')].filter((l) => l.href.includes("millennium") && SHARED.test(l.href));
  }

  // the accent colors and sliders are <style> blocks Millennium adds to the window it injects
  function variableStyles() {
    return [...document.querySelectorAll("style")].filter((s) => s.id === "RootColors" || s.id.startsWith("millennium-slider-"));
  }

  function scan() {
    for (const prefix of PREFIXES) {
      for (let uid = 0; uid <= MAX_UID; uid++) {
        const name = prefix + uid;
        if (!known.has(name) && window.open("", name)) known.add(name); // null when no such window exists
      }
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

  function inject(win) {
    const head = win.document?.head;
    if (!head) return;
    watchMenu(win);
    const have = new Set([...head.querySelectorAll("link[data-vf]")].map((l) => l.href));
    for (const link of themeLinks()) {
      if (have.has(link.href)) continue;
      const copy = win.document.createElement("link");
      copy.rel = "stylesheet";
      copy.href = link.href;
      copy.dataset.vf = "1";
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

  function tick() {
    if (ticks++ % RESCAN_EVERY === 0) scan();
    for (const name of [...known]) {
      try {
        const win = window.open("", name);
        if (win) inject(win);
        else known.delete(name);
      } catch (e) {
        known.delete(name);
      }
    }
  }

  setInterval(tick, 2000);
  tick();
})();


// Achievements page in Big Picture: same as the desktop panel (see libraryroot.custom.js). Steam's "Show Global Stats" switch
// becomes "Hide Global Stats", drawn mirrored by the CSS, and Steam's own switch is turned on once when it appears, so global
// stats are shown by default and the Hide switch starts off.
(function () {
  function update() {
    document.querySelectorAll('[role="switch"]').forEach((sw) => {
      const label = sw.previousElementSibling;
      if (!label || !/^(Show|Hide) Global Stats$/.test(label.textContent.trim())) return;
      if (!sw.hasAttribute("data-vf-hide-switch")) sw.setAttribute("data-vf-hide-switch", "");
      if (label.textContent !== "Hide Global Stats") label.textContent = "Hide Global Stats";
      if (!sw.__vfDefaulted) { sw.__vfDefaulted = true; if (sw.getAttribute("aria-checked") === "false") sw.click(); }
    });
  }
  function start() {
    if (!document.body) return setTimeout(start, 300);
    new MutationObserver(update).observe(document.body, { childList: true, subtree: true });
    update();
  }
  start();
})();

// tiles that show a caption bar below the art get class vf-sub (the CSS used :has(), which made controller navigation lag)
(function () {
  let queued = false;
  function tag() {
    queued = false;
    document.querySelectorAll(".LibraryItemBoxSubscript").forEach((s) => {
      const box = s.parentElement;
      if (box && !box.classList.contains("vf-sub")) box.classList.add("vf-sub");
    });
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
