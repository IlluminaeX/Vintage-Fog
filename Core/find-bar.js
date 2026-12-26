// Find-in-page popup: tags <html> so widgets.css can hide its scroll bars without an html:has(.FindBar) rule (that made Steam recheck the whole page on every change).
(function () {
  if (document.title === "Steam" || document.title === "Steam Big Picture Mode") return;
  const check = () => { const f = !!document.querySelector(".FindBar"); if (f !== document.documentElement.hasAttribute("data-vf-findbar")) document.documentElement.toggleAttribute("data-vf-findbar", f); };
  const start = () => { if (!document.body) return setTimeout(start, 300); new MutationObserver(() => requestAnimationFrame(check)).observe(document.body, { childList: true, subtree: true }); check(); };
  start();
})();
