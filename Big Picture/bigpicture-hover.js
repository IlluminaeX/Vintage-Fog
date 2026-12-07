// Steam only loads the post text on a What's New card when the card is focused, and mouse hover alone doesn't focus it,
// so hovered cards show just the "NEWS" tag. Focus the card under the mouse so its text loads.
// Right after launch Steam may not be ready for that first focus, so while the text is still empty the focus is repeated.
// Cards only get the Focusable class after the first navigation, so they are matched by their own class.
// Steam scrolls a focused card into view, which would make the page jump under the mouse, so scrolling is held still
// while the hover focus is applied.
(function () {
  const RETRY_MS = [150, 400, 900, 1800];
  const HOLD_MS = 700;

  const nativeScrollIntoView = Element.prototype.scrollIntoView;
  let holdUntil = 0;
  Element.prototype.scrollIntoView = function (...args) {
    if (performance.now() < holdUntil) return;
    return nativeScrollIntoView.apply(this, args);
  };

  function scrollOffsets(el) {
    const saved = [];
    for (let node = el; node; node = node.parentElement) {
      // containers resting at offset 0 count too: Steam may scroll them away from it
      if (node.scrollHeight > node.clientHeight || node.scrollWidth > node.clientWidth) saved.push([node, node.scrollTop, node.scrollLeft]);
    }
    return saved;
  }

  // Steam animates its scrolling, so smooth scrolling is switched off while holding: a restore then lands at once
  const instant = document.createElement("style");
  instant.textContent = "* { scroll-behavior: auto !important; }";

  function focusInPlace(card) {
    const saved = scrollOffsets(card);
    const until = (holdUntil = performance.now() + HOLD_MS);
    let active = true;
    const restore = () => {
      for (const [node, top, left] of saved) {
        if (node.scrollTop !== top || node.scrollLeft !== left) node.scrollTo({ top, left, behavior: "instant" });
      }
    };
    const release = () => {
      if (!active) return;
      active = false;
      instant.remove();
      for (const type of ["wheel", "keydown"]) window.removeEventListener(type, release, true);
      document.removeEventListener("scroll", restore, true);
    };
    // a wheel turn or key press is the user scrolling on purpose
    for (const type of ["wheel", "keydown"]) window.addEventListener(type, release, true);
    document.addEventListener("scroll", restore, true);
    document.head.appendChild(instant);
    card.focus({ preventScroll: true });
    (function tick() {
      if (!active) return;
      restore();
      if (performance.now() > until) release();
      else requestAnimationFrame(tick);
    })();
  }

  function refocus(card, attempt) {
    if (attempt >= RETRY_MS.length) return;
    setTimeout(() => {
      if (!card.matches(":hover")) return;
      if (card.querySelector(".SummaryText")?.textContent.trim()) return;
      card.blur();
      focusInPlace(card);
      refocus(card, attempt + 1);
    }, RETRY_MS[attempt]);
  }

  document.addEventListener(
    "mouseover",
    (e) => {
      const card = e.target.closest?.(".EventPreviewContainer");
      if (!card) return;
      if (document.activeElement !== card) focusInPlace(card);
      refocus(card, 0);
    },
    true
  );
})();
