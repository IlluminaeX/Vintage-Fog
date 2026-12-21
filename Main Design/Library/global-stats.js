// "Show Global Stats" -> "Hide Global Stats" in every window that has the switch but that skin.json cannot match by title (the overlay's
// Achievements popup has an empty title, so achievements-window.js never reached it). Loaded for all windows, so it does nothing until a
// Show/Hide Global Stats label appears, and skips the main window (libraryroot.custom.js does the same there). Look: see widgets.css.
(function () {
  if (document.title === "Steam" || document.title === "Steam Big Picture Mode") return;
  let queued = false;
  function update() {
    queued = false;
    document.querySelectorAll('[role="switch"]').forEach((sw) => {
      const label = sw.previousElementSibling;
      if (!label || !/^(Show|Hide) Global Stats$/.test(label.textContent.trim())) return;
      if (!sw.hasAttribute("data-vf-hide-switch")) sw.setAttribute("data-vf-hide-switch", "");
      if (label.textContent !== "Hide Global Stats") label.textContent = "Hide Global Stats";
      // starts "off" (stats shown): Steam's own switch is "on" for that, turned on once when it appears
      if (!sw.__vfDefaulted) { sw.__vfDefaulted = true; if (sw.getAttribute("aria-checked") === "false") sw.click(); }
    });
  }
  function start() {
    if (!document.body) return setTimeout(start, 300);
    new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(update); } }).observe(document.body, { childList: true, subtree: true });
    update();
  }
  start();
})();

// Find-in-page popup: tags <html> so widgets.css can hide its scroll bars without an html:has(.FindBar) rule (that made Steam recheck the whole page on every change).
(function () {
  if (document.title === "Steam" || document.title === "Steam Big Picture Mode") return;
  const check = () => { const f = !!document.querySelector(".FindBar"); if (f !== document.documentElement.hasAttribute("data-vf-findbar")) document.documentElement.toggleAttribute("data-vf-findbar", f); };
  const start = () => { if (!document.body) return setTimeout(start, 300); new MutationObserver(() => requestAnimationFrame(check)).observe(document.body, { childList: true, subtree: true }); check(); };
  start();
})();
