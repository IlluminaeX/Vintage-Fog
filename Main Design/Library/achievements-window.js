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
