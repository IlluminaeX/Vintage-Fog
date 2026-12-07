// Vintage Fog - replay the menu slide-in every time a menu window opens.
// Steam keeps the top-bar dropdowns (Store, Library, Community, profile, Steam, Millennium) and the tray menu as hidden windows
// and only shows them again, so the CSS animation would play once.
// Restarting it once the window shows was too late: the window first painted the finished menu, then everything jumped back
// to the start of the animation (a flash). So while the window is hidden the items are already put at the start
// (html.vf-menu-primed, see animations.css); the first frame shown is the start, and the animation is let go on the next frame.
(function () {
  var root = document.documentElement;
  function replay() {
    document.querySelectorAll('.contextMenu, .contextMenuContents, .contextMenuItem').forEach(function (el) {
      el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    });
  }
  function prime() { root.classList.add('vf-menu-primed'); }
  var lastPlay = 0;
  function play() {
    lastPlay = Date.now();
    if (!root.classList.contains('vf-menu-primed')) return replay();
    requestAnimationFrame(function () { root.classList.remove('vf-menu-primed'); });
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') play(); else prime();
  });
  // some menu windows are shown without a visibility change; focus covers those, but not right after a play
  // (restarting an animation that just began is what made it flash), and not while the mouse is already over the menu:
  // moving between items that open submenus (Trading, Manage...) hands focus back to this window each time, which
  // replayed the whole list
  window.addEventListener('focus', function () {
    if (Date.now() - lastPlay > 600 && !root.matches(':hover')) play();
  });
  if (document.visibilityState !== 'visible') prime();
})();
