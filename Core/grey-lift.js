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
    // Steam's 100% achievements icon: a 36x36 svg whose yellow circle has an orange outline. Its svg is tagged so widgets.css
    // can draw the rosette over it (an svg:has() selector did this before, and made scrolling stutter).
    if (el.tagName === "circle") {
      if (el.getAttribute("fill") === "#FFC82C" && el.getAttribute("stroke") === "#FFAB2C") el.parentNode?.setAttribute?.("data-vf-rosette", "");
      return;
    }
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
      // checking colours makes the browser work out styles, so it waits until the page is idle rather than landing mid-scroll
      if (pending.size && !timer) timer = setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(flush, { timeout: 800 }) : flush()), 120);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  start();
})();

// Confirm dialogs whose action blocks, removes, deletes or uninstalls something: Steam marks only some of them Destructive
// (Remove as Friend is, Block All Communication isn't). The rest are tagged .vf-destructive (the dialog and, in the main
// window, its ModalPosition) so widgets.css gives their action button the red pill in every window.
(function () {
  if (window.__vfDestructive) return;
  window.__vfDestructive = true;
  const WORDS = /^(block|remove|delete|uninstall|unfriend|leave|kick|ban|discard|erase|clear|reset|revoke|deauthorize|forget|unlink|disable|end)\b/i;
  const tag = (root) => {
    const dialogs = root.matches && root.matches(".GenericConfirmDialog, .DialogContent") ? [root] : (root.querySelectorAll ? root.querySelectorAll(".GenericConfirmDialog, .DialogContent") : []);
    for (const d of dialogs) {
      const btn = d.querySelector(".DialogButton.Primary");
      if (!btn || !WORDS.test(btn.textContent.trim())) continue;
      d.classList.add("vf-destructive");
      const pos = d.closest(".ModalPosition");
      if (pos) pos.classList.add("vf-destructive");
    }
  };
  const start = () => {
    if (!document.body) return setTimeout(start, 200);
    tag(document.body);
    new MutationObserver((recs) => {
      for (const r of recs) for (const n of r.addedNodes) if (n.nodeType === 1) { try { tag(n); } catch (e) {} }
    }).observe(document.body, { childList: true, subtree: true });
  };
  start();
})();

// Friends list: the friend whose chat is open in this window is tagged .vf-active-chat so friends.custom.css can
// highlight their row (Steam itself marks only the chat tab, not the list row).
(function () {
  if (window.__vfActiveChat) return;
  window.__vfActiveChat = true;
  let timer = 0;
  const update = () => {
    timer = 0;
    const tab = document.querySelector(".ChatTab.Active .ChatTabContent_Friend .playerName");
    const name = tab ? tab.textContent.trim() : "";
    for (const row of document.querySelectorAll(".friendlistListContainer .friend.vf-active-chat, .friendCategoryContainer .friend.vf-active-chat")) {
      const n = row.querySelector(".playerName");
      if (!name || !n || n.textContent.trim() !== name) row.classList.remove("vf-active-chat");
    }
    if (!name) return;
    for (const row of document.querySelectorAll(".friendCategoryContainer .friend, .friendlistListContainer .friend")) {
      const n = row.querySelector(".playerName");
      if (n && n.textContent.trim() === name) row.classList.add("vf-active-chat");
    }
  };
  const start = () => {
    if (!document.body) return setTimeout(start, 300);
    if (!document.documentElement.classList.contains("friendsui-container")) return; // friends and chat windows only
    update();
    new MutationObserver(() => { if (!timer) timer = setTimeout(update, 150); })
      .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  };
  start();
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

// Button colours by meaning: a button whose label is a destructive action (Uninstall, Delete, Remove, Block) is tagged
// data-vf-tone="danger" and one that agrees or confirms (OK, Yes, Confirm, Apply...) data-vf-tone="good"; widgets.css colours
// them red and green. Everything else keeps the theme's gold or glass. The action button of a dialog already marked destructive
// (above) stays red whatever it says.
(function () {
  if (window.__vfTones) return;
  window.__vfTones = true;
  const DANGER = /^(uninstall|delete|remove|block|sign out|log out|logout|switch account|cancel (download|install|update|queue|all)|leave|unfriend|unlink|revoke|deauthorize)\b/i;
  const GOOD = /^(ok|okay|yes|confirm|apply|accept|agree|allow|save|done|finish|got it|enable|join)\b/i;
  const tone = (btn) => {
    const label = (btn.textContent || "").trim();
    let t = "";
    if (label && label.length < 40) {
      if (DANGER.test(label)) t = "danger";
      else if (GOOD.test(label) && !/^save as/i.test(label) && !btn.closest(".vf-destructive")) t = "good"; // "Save as Dynamic Collection" makes something new: it stays gold
    }
    if (!label && btn.querySelector('svg path[d*="29.2952"]')) t = "danger"; // icon-only trash can button
    if (t) { if (btn.getAttribute("data-vf-tone") !== t) btn.setAttribute("data-vf-tone", t); }
    else if (btn.hasAttribute("data-vf-tone")) btn.removeAttribute("data-vf-tone");
  };
  const scan = (root) => {
    if (root.matches && root.matches(".DialogButton")) tone(root);
    if (root.querySelectorAll) root.querySelectorAll(".DialogButton").forEach(tone);
  };
  let pending = new Set(), timer = 0;
  const flush = () => { timer = 0; const l = [...pending]; pending.clear(); for (const n of l) if (n.isConnected) { try { scan(n); } catch (e) {} } };
  const start = () => {
    if (!document.body) return setTimeout(start, 200);
    scan(document.body);
    new MutationObserver((recs) => {
      for (const r of recs) {
        if (r.type === "characterData") { const p = r.target.parentElement; if (p) pending.add(p.closest(".DialogButton") || p); continue; }
        for (const n of r.addedNodes) if (n.nodeType === 1) pending.add(n);
      }
      if (pending.size && !timer) timer = setTimeout(flush, 40);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  start();
})();

// Status text by meaning: short labels that report a state are tagged data-vf-state so widgets.css can colour them
//   ok    green  Installed, Up to date, Download complete, Verified...
//   warn  amber  Low disk space, Paused, Update required, Offline mode...
//   bad   red    Error, Failed...
// Only small text-only elements are looked at, never inputs, the game list, or things you typed.
(function () {
  if (window.__vfStates) return;
  window.__vfStates = true;
  const OK = /^(installed|up to date|download(ed)? complete|verified|ready to play|synced|cloud sync complete|update complete)\b/i;
  const WARN = /(low disk space|not enough (disk )?space|^paused|download(s)? paused|update required|update available|needs? (an )?update|offline mode|update queued)/i;
  const BAD = /(\berror\b|\bfailed\b|\bfailure\b|could not (download|install|update|verify)|disk write)/i;
  const SKIP = ".GameListEntryContainer, .DialogCheckbox, .DialogToggle, .FilterBucket, .DialogLabel, .Field, input, textarea, select, [contenteditable], .DialogInput, .DialogButton, .ChatEntry, .chatMessage, .ChatMessageBlock, .friend, .vf-card-logo";
  const check = (el) => {
    let s = "";
    if (!el.childElementCount) {
      const t = (el.textContent || "").trim();
      if (t.length >= 3 && t.length <= 48 && !el.closest(SKIP)) s = OK.test(t) ? "ok" : BAD.test(t) ? "bad" : WARN.test(t) ? "warn" : "";
    }
    if (s) { if (el.getAttribute("data-vf-state") !== s) el.setAttribute("data-vf-state", s); }
    else if (el.hasAttribute("data-vf-state")) el.removeAttribute("data-vf-state");
  };
  const scan = (root) => {
    const list = root.querySelectorAll ? root.querySelectorAll("span, div, p, a, h3, h4") : [];
    if (root.matches && root.matches("span, div, p, a, h3, h4")) check(root);
    list.forEach(check);
  };
  const pending = new Set(); let timer = 0;
  const flush = () => { timer = 0; const l = [...pending]; pending.clear(); for (const n of l) if (n.isConnected) { try { scan(n); } catch (e) {} } };
  const start = () => {
    if (!document.body) return setTimeout(start, 200);
    scan(document.body);
    new MutationObserver((recs) => {
      for (const r of recs) {
        if (r.type === "characterData") { const p = r.target.parentElement; if (p) pending.add(p.parentElement || p); continue; }
        for (const n of r.addedNodes) if (n.nodeType === 1) pending.add(n);
      }
      if (pending.size && !timer) timer = setTimeout(flush, 120);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  start();
})();
