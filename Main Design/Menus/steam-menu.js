// The Steam button's dropdown (its own popup window, "Steam Root Menu"):
//   - drops the trailing "..." from item labels ("Change Account..." becomes "Change Account")
//   - keeps a single divider, the one between Restore Game Backup and Settings, and hides the others
//     (including the one Millennium adds above Restart)
// Steam rebuilds the menu each time it opens, so this re-applies whenever the menu's content changes.
// Dividers are hidden through a data attribute and a stylesheet rule rather than an inline style,
// because Steam re-renders them and clears inline styles.
(function () {
  function tidy() {
    for (const item of document.querySelectorAll(".MenuItem:not(.Separator)")) {
      const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const trimmed = node.nodeValue.replace(/\s*(\.\.\.|…)\s*$/, "");
        if (trimmed !== node.nodeValue) node.nodeValue = trimmed;
      }
    }
    const separators = [...document.querySelectorAll(".MenuItem.Separator")];
    // the divider to keep sits right above Settings; if the label is in another language, keep the third one
    let keep = separators.find((sep) => {
      const next = sep.nextElementSibling;
      return next && next.textContent.trim() === "Settings";
    });
    if (!keep) keep = separators[2];
    for (const sep of separators) {
      if (sep === keep) sep.removeAttribute("data-vf-hidden");
      else if (!sep.hasAttribute("data-vf-hidden")) sep.setAttribute("data-vf-hidden", "");
    }
  }

  function start() {
    if (!document.head || !document.body) return setTimeout(start, 200);
    const style = document.createElement("style");
    style.textContent = ".MenuItem.Separator[data-vf-hidden] { display: none !important; }";
    document.head.appendChild(style);
    // characterData: Steam may rewrite a label's text in place; the checks in tidy() keep this from looping
    new MutationObserver(tidy).observe(document.body, { childList: true, subtree: true, characterData: true });
    tidy();
  }

  start();
})();
