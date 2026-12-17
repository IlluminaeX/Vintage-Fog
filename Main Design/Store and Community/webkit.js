// Vintage Fog - store pages: the "in your library" box for games you own becomes one row (flag, text, Play button).
// (The LuaTools Play Now box that used to be here is now the LuaTools Tools plugin.)
(function () {
  // games you own: Steam puts the "in your library" line above its panel and the Play button inside it.
  // Both go into one row inside the panel, like the other boxes.
  function restyleOwned() {
    const owned = document.querySelector(".game_area_already_owned.page_content");
    const stats = document.querySelector(".game_area_play_stats");
    if (!owned || !stats || stats.classList.contains("vf-owned")) return;
    const ctn = owned.querySelector(".game_area_already_owned_ctn");
    const btn = stats.querySelector(".game_area_already_owned_btn");
    const row = document.createElement("div");
    row.className = "vf-play-now-row";
    if (ctn) row.appendChild(ctn);
    if (btn) row.appendChild(btn);
    stats.classList.add("vf-owned");
    stats.insertBefore(row, stats.firstChild);
    owned.appendChild(stats);
  }
  restyleOwned();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", restyleOwned);
})();

// Achievements pages: Steam has a "Show Global Stats" switch (how many players have each achievement), off by default.
// It becomes a "Hide Global Stats" switch, drawn mirrored by the CSS: Steam's "off" (its default, stats hidden)
// looks on, and Steam's "on" (stats shown) looks off. Steam's own setting is left alone, and it is switched on once when the page opens, so global stats are shown by default (the Hide switch starts off).
(function () {
  if (location.hostname !== "steamcommunity.com" || !/\/achievements(\/|$)/.test(location.pathname)) return;

  function findSwitch() {
    const label = [...document.querySelectorAll("span")].find((s) => /^(Show|Hide) Global Stats$/.test(s.textContent.trim()));
    return label && [label, label.parentElement.querySelector('[role="switch"]')];
  }

  function update() {
    const found = findSwitch();
    if (!found || !found[1]) return;
    const [label, sw] = found;
    // a data attribute, because React rewrites the class list
    if (!sw.hasAttribute("data-vf-hide-switch")) sw.setAttribute("data-vf-hide-switch", "");
    if (label.textContent !== "Hide Global Stats") label.textContent = "Hide Global Stats";
    // the switch starts "off" (global stats shown): Steam's own switch is "on" for that, so it is turned on once when it appears
    if (!sw.__vfDefaulted) { sw.__vfDefaulted = true; if (sw.getAttribute("aria-checked") === "false") sw.click(); }
  }

  function start() {
    if (!document.body) return setTimeout(start, 200);
    new MutationObserver(update).observe(document.body, { childList: true, subtree: true });
    update();
  }
  start();
})();

// Readable grey text: the same script as grey-lift.js (client windows load that file through skin.json).
// Vintage Fog - readable grey text.
// Steam colors a lot of secondary text in flat greys (#acb2b8, #8b929a, #62696e ...) that sink into the theme's dark backgrounds.
// Text drawn in one of those greys is tagged data-vf-grey="1|2|3" (darkest to lightest), and widgets.css lifts each tier
// to a readable theme color, so dimmer text still stays dimmer than normal text.
// Very dark text (dark labels on gold or light buttons) and colored text are left alone.
(function () {
  if (window.__vfGreyLift) return;
  window.__vfGreyLift = true;

  function rgbOf(c) {
    const v = c.match(/[\d.]+/g);
    if (!v) return null;
    if (c.startsWith("rgb")) return [+v[0], +v[1], +v[2], v[3] === undefined ? 1 : +v[3]];
    if (c.startsWith("color(srgb")) return [v[0] * 255, v[1] * 255, v[2] * 255, v[3] === undefined ? 1 : +v[3]];
    return null;
  }

  function tier(c) {
    const v = rgbOf(c);
    if (!v || v[3] < 0.5) return 0;
    const mx = Math.max(v[0], v[1], v[2]), mn = Math.min(v[0], v[1], v[2]);
    if (mx - mn > 40) return 0; // a real color, not grey
    const l = (mx + mn) / 2;
    if (l < 85 || l >= 200) return 0; // dark text on a light fill, or already bright
    return l < 125 ? 1 : l < 165 ? 2 : 3;
  }

  const SKIP = { INPUT: 1, TEXTAREA: 1, OPTION: 1, SELECT: 1, SCRIPT: 1, STYLE: 1, NOSCRIPT: 1 };

  function check(el) {
    if (SKIP[el.tagName] || el.hasAttribute("data-vf-grey")) return;
    let text = false;
    for (let n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.nodeValue.trim()) { text = true; break; }
    if (!text) return;
    const t = tier(getComputedStyle(el).color);
    if (t) el.setAttribute("data-vf-grey", t);
  }

  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    check(root);
    const all = root.getElementsByTagName("*");
    for (let i = 0; i < all.length; i++) check(all[i]);
  }

  let pending = new Set(), timer = null;
  function flush() {
    timer = null;
    const roots = pending; pending = new Set();
    roots.forEach((r) => { if (r.isConnected) scan(r); });
  }

  function start() {
    if (!document.body) return setTimeout(start, 200);
    scan(document.body);
    new MutationObserver((recs) => {
      for (const r of recs) {
        if (r.type === "childList") r.addedNodes.forEach((n) => { if (n.nodeType === 1) pending.add(n); else if (n.parentElement) pending.add(n.parentElement); });
        else if (r.target.nodeType === 1) pending.add(r.target);
        else if (r.target.parentElement) pending.add(r.target.parentElement);
      }
      if (pending.size && !timer) timer = setTimeout(flush, 120);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  start();
})();

// Back-to-top buttons on store and community pages (Steam's own "Back to top" tab and Augmented Steam's round arrow):
// Steam's jumps straight to the top, so the press is taken over and the page glides up with the same ease-out the
// library's back-to-top uses. Scrolling yourself during it stops it. With reduced motion on in Windows, the jump is kept.
(function () {
  if (window.__vfBackToTop) return;
  window.__vfBackToTop = true;
  let run = 0;
  const isButton = (el) => {
    const hit = el.closest && el.closest('#BackToTop, .apphub_BackToTop, [class*="BackToTop"], [class*="backtotop"], [class*="back_to_top"], body > button[class*="svelte-"]');
    if (!hit) return null;
    if (hit.tagName === "BUTTON" && hit.textContent.trim() !== "\u25B2") return null; // only Augmented Steam's arrow
    return hit;
  };
  const scroller = () => {
    const doc = document.scrollingElement || document.documentElement;
    if (doc.scrollTop > 0) return doc;
    const t = document.querySelector("#StoreTemplate, #CommunityTemplate");
    return t && t.scrollTop > 0 ? t : doc;
  };
  document.addEventListener("click", (e) => {
    if (!isButton(e.target) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const el = scroller();
    const from = el.scrollTop;
    if (from <= 0) return;
    const time = Math.min(650, 220 + from / 10);
    const start = performance.now();
    const id = ++run;
    const ease = (t) => 1 - Math.pow(1 - t, 4);
    (function step(now) {
      if (id !== run) return;
      const t = Math.min(1, (now - start) / time);
      el.scrollTop = Math.round(from * (1 - ease(t)));
      if (t < 1) requestAnimationFrame(step);
    })(start);
  }, true);
  const stop = () => { run++; };
  document.addEventListener("wheel", stop, { capture: true, passive: true });
  document.addEventListener("touchstart", stop, { capture: true, passive: true });
})();

// The page scrollbar's fog (webkit.css) is drawn at the window's size; vw/vh don't resolve inside scrollbar styles, so the size is kept here in pixels.
(function () {
  if (window.__vfWinSize) return;
  window.__vfWinSize = true;
  const set = () => {
    const r = document.documentElement;
    if (!r) return;
    r.style.setProperty("--vf-win-w", innerWidth + "px");
    r.style.setProperty("--vf-win-h", innerHeight + "px");
  };
  set();
  addEventListener("resize", set);
})();

// Marks which store section you're on (html[data-vf-page="cart"|"wishlist"|...]) so the store bar can highlight Cart or
// Wishlist to match. The store's pages change address without reloading, so it follows history changes too.
(function () {
  if (window.__vfPage) return; window.__vfPage = true;
  const set = () => { const r = document.documentElement; if (r) r.setAttribute("data-vf-page", (location.pathname.split("/")[1] || "home").toLowerCase()); };
  set();
  for (const k of ["pushState", "replaceState"]) { const o = history[k]; history[k] = function () { const x = o.apply(this, arguments); set(); return x; }; }
  addEventListener("popstate", set);
})();

// Decline buttons: any button whose label starts with "Decline" (gift, invite, voice chat...) is tagged data-vf-decline (an attribute,
// because React drops classes it didn't add), and widgets.css makes it red like the other destructive buttons.
// Kept identical in Core/grey-lift.js (client windows) and webkit.js (store and community pages).
(function () {
  if (window.__vfDecline) return;
  window.__vfDecline = true;
  const SEL = 'button, [role="button"], .DialogButton, [class*="btn_"], [class*="btnv6_"], input[type="button"], input[type="submit"]';
  const label = (el) => (el.tagName === "INPUT" ? el.value : el.textContent).trim();
  const check = (el) => {
    const text = el.textContent.length > 60 ? "" : label(el); // a long text is a container, not a button label
    const on = /^(decline\b|yes,?\s+block\b)/i.test(text) && !el.querySelector(SEL);
    if (on !== el.hasAttribute("data-vf-decline")) el.toggleAttribute("data-vf-decline", on);
  };
  const scan = (root) => {
    if (root.matches(SEL)) check(root);
    const near = root.closest(SEL);
    if (near && near !== root) check(near);
    root.querySelectorAll(SEL).forEach(check);
  };
  // collected and checked while the page is idle, so it never lands in the middle of a scroll
  const pending = new Set();
  let timer = 0;
  const flush = () => {
    timer = 0;
    const list = [...pending];
    pending.clear();
    for (const el of list) if (el.isConnected) { try { scan(el); } catch (e) {} }
  };
  const start = () => {
    if (!document.body) return setTimeout(start, 200);
    scan(document.body);
    new MutationObserver((recs) => {
      for (const r of recs) {
        for (const n of r.type === "childList" ? r.addedNodes : [r.target]) {
          const el = n.nodeType === 1 ? n : n.parentElement;
          if (el) pending.add(el);
        }
      }
      if (pending.size && !timer) timer = setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(flush, { timeout: 400 }) : flush()), 60);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  start();
})();

// Review ratings: tag each one with how good it is (-4 to 4) so webkit.css can color it. Steam's classes only say positive, mixed or negative.
(function () {
  if (window.__vfRating) return;
  window.__vfRating = true;
  const SEL = ".game_review_summary, .ar-Pie428S4-, .VYzpavMEA5M-, ._0uIJq8Pia8Q-" /* last one: wishlist */;
  const RATING = /^(overwhelmingly |very |mostly )?(positive|negative)\b|^mixed\b/i;
  const STRENGTH = { overwhelmingly: 4, very: 3, mostly: 1 };
  const check = (el) => {
    const m = RATING.exec(el.textContent.trim());
    const v = !m ? "" : !m[2] ? "0" : String((m[1] ? STRENGTH[m[1].trim().toLowerCase()] : 2) * (/^p/i.test(m[2]) ? 1 : -1));
    if (v === (el.getAttribute("data-vf-rating") || "")) return;
    if (v) el.setAttribute("data-vf-rating", v); else el.removeAttribute("data-vf-rating");
  };
  const scan = (root) => {
    const near = root.closest(SEL);
    if (near) check(near);
    root.querySelectorAll(SEL).forEach(check);
  };
  const pending = new Set();
  let timer = 0;
  const flush = () => {
    timer = 0;
    const list = [...pending];
    pending.clear();
    for (const el of list) if (el.isConnected) { try { scan(el); } catch (e) {} }
  };
  const start = () => {
    if (!document.body) return setTimeout(start, 200);
    scan(document.body);
    new MutationObserver((recs) => {
      for (const r of recs) {
        for (const n of r.type === "childList" ? r.addedNodes : [r.target]) {
          const el = n.nodeType === 1 ? n : n.parentElement;
          if (el) pending.add(el);
        }
      }
      if (pending.size && !timer) timer = setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(flush, { timeout: 400 }) : flush()), 60);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  start();
})();

// Store page game logo: the page's title is swapped for the game's logo (the same one the library shows, custom ones included).
// A store page can't see the client's artwork files, so it asks the library window for the address through Steam's own
// browser bridge (see "Game logos" in Main Design/Library/libraryroot.custom.js). The library window answers
// with nothing when the "Store page logo" option is off. Without an answer the normal title stays.
(function () {
  try {
    const m = location.pathname.match(/^\/app\/(\d+)/);
    const bridge = window.SteamClient && window.SteamClient.BrowserView;
    if (!m || !bridge || !bridge.PostMessageToParent) return;
    const appid = Number(m[1]);
    const root = document.documentElement;
    const run = () => {
      const title = document.getElementById("appHubAppName");
      if (!title) return;
      // keep the name hidden until the answer is in, so it doesn't show first and then swap
      root.classList.add("vf-logo-wait");
      const release = () => root.classList.remove("vf-logo-wait");
      setTimeout(release, 1500);
      bridge.RegisterForMessageFromParent((name, json) => {
        if (name !== "vf-logo-res") return;
        let d;
        try { d = JSON.parse(json); } catch (e) { return; }
        if (!d || d.appid !== appid) return;
        if (!d.src) return release();
        const img = document.createElement("img");
        img.className = "vf-store-logo";
        img.alt = title.textContent;
        if (d.view) img.style.objectViewBox = d.view;
        img.onload = () => { title.setAttribute("aria-label", title.textContent); title.classList.add("vf-title-logo"); title.appendChild(img); release(); };
        img.onerror = release;
        img.src = d.src;
      });
      bridge.PostMessageToParent("vf-logo-req", JSON.stringify({ appid }));
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(run, 50), { once: true });
    else setTimeout(run, 50);
  } catch (e) { /* the page works without it */ }
})();

// Button shape: web pages don't get the theme's option files, so the library window says whether "Button shape" is Circular
// (see "Store page title" in libraryroot.custom.js) and the page's button radius token is changed to match. Squares need no message.
(function () {
  try {
    const bridge = window.SteamClient && window.SteamClient.BrowserView;
    if (!bridge || !bridge.PostMessageToParent) return;
    bridge.RegisterForMessageFromParent((name, json) => {
      if (name !== "vf-shape-res") return;
      let d;
      try { d = JSON.parse(json); } catch (e) { return; }
      if (d && d.hideFooter) document.documentElement.setAttribute("data-vf-no-footer", ""); // "Page footer" = Hidden
      if (d && d.blueThumbs) { // "Thumbs up colour" = Steam blue
        const s = document.documentElement.style;
        s.setProperty("--vf-up-hi", "#a6dcff"); s.setProperty("--vf-up-lo", "#1a9fff"); s.setProperty("--vf-up-base", "#0c5c9c");
      }
      if (d && d.circular) {
        document.documentElement.style.setProperty("--vf-btn-radius", "999px");
        document.documentElement.style.setProperty("--vf-btn-radius-sm", "999px");
      }
    });
    bridge.PostMessageToParent("vf-shape-req", "{}");
  } catch (e) { /* the page works without it */ }
})();

// The thumb on "You reviewed this game" is a plain picture (a blue PNG) that the theme could only tint. It is swapped for the same
// 3D thumb the review buttons use (class H2acnhvyOf8-, styled in webkit.css, with the bob on hover), drawn from the same outline.
// The :steamthumbsup: / :steamthumbsdown: emoticons (comment emoji picker and posted comments) get the same thumb, small.
(function () {
  try {
    const D = "M126.16,44c-0.18-1.38-0.8-3.93-2.71-4.15c0,0-16.02-1.85-18.59,12.29c0,0-5.13,18.82,9.41,46.21l-15.08,0.64H68.51c-10.2,0-18.45,10.81-18.51,24.16h44.89c1.87,0,3.38,1.51,3.38,3.38c0,1.86-1.51,3.38-3.38,3.38H51.86l5.43,19.22h43.68c1.86,0,3.38,1.51,3.38,3.38c0,1.86-1.52,3.37-3.38,3.37H59.2l5.43,19.23h33.45c1.86,0,3.38,1.51,3.38,3.37c0,1.86-1.51,3.38-3.38,3.38H67.09c5.27,11.59,13.82,20.4,23.03,20.4h68.13l21.34-62.23C174.13,134.96,132.53,92.42,126.16,44z M208.44,154.04c-1.8-3.64-4.9-6.36-8.74-7.67l-7.55-2.57L170.86,206l7.56,2.59c3.84,1.32,7.99,1.05,11.64-0.74c3.65-1.79,6.36-4.89,7.67-8.73l11.45-33.45C210.49,161.82,210.23,157.69,208.44,154.04z";
    const swap = (root) => {
      const imgs = root.querySelectorAll ? root.querySelectorAll('.recommendation_area .thumb img[src*="thumbsUp"], .recommendation_area .thumb img[src*="thumbsDown"], .review_box .vote_header .thumb img[src*="thumbsUp"], .review_box .vote_header .thumb img[src*="thumbsDown"], img.emoticon[src*="steamthumbsup"], img.emoticon[src*="steamthumbsdown"]') : [];
      for (const img of imgs) {
        const down = /thumbsdown/i.test(img.src);
        const box = document.createElement("div");
        box.className = "H2acnhvyOf8-" + (down ? " Q-ri1pkIYZs-" : "") + (img.classList.contains("emoticon") ? " vf-emo-thumb" : "");
        if (img.alt || img.title) box.setAttribute("title", img.title || img.alt);
        box.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><path ' + (down ? 'transform="rotate(180 128 128)" ' : "") + 'd="' + D + '"/></svg>';
        img.replaceWith(box);
      }
    };
    const start = () => {
      if (!document.body) return setTimeout(start, 200);
      swap(document.body);
      new MutationObserver((recs) => { for (const r of recs) for (const n of r.addedNodes) if (n.nodeType === 1) swap(n); }).observe(document.body, { childList: true, subtree: true });
    };
    start();
  } catch (e) { /* the picture stays */ }
})();

// Site Map shortcut: a square parchment button with a folded-map icon, fixed at the top right of every store page (under Extendium's
// extension icons, right of Wishlist). Steam only links the map from the footer. Styled in webkit.css (#vf-sitemap-btn).
(function () {
  try {
    if (location.hostname !== "store.steampowered.com") return;
    if (location.pathname.indexOf("/marketingmessages") === 0) return; // the small special-offers popout at Steam startup is not a store page
    const add = () => {
      if (!document.body) return setTimeout(add, 200);
      if (document.getElementById("vf-sitemap-btn")) return;
      const a = document.createElement("a");
      a.id = "vf-sitemap-btn";
      a.href = "https://store.steampowered.com/sitemap";
      a.title = "Site Map";
      a.setAttribute("aria-label", "Store Site Map");
      a.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/><path class="vf-x" d="M10.8 9.6l2.4 2.4M13.2 9.6l-2.4 2.4" stroke="#b3261e" stroke-width="2"/></svg>';
      document.body.appendChild(a);
    };
    add();
  } catch (e) { /* no shortcut */ }
})();
