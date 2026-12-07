// Vintage Fog: Big Picture intro.
// Optional Steam startup movie, then a fog and particle title scene. Continue with the bottom face button
// (A / Cross) or Space / Enter / X on a keyboard. With the switch-account option on, the top face button
// (Y / Triangle) or the Y key sends Steam to its own account chooser. Options arrive as flags set by the
// other files in intro/.
(function () {
  // Not signed in means Steam is showing its own account chooser / login. Stay out of its way.
  const SIGNED_OUT_ID = "76561197960265728";
  const userId = (window.opener ?? window).App?.m_CurrentUser?.strSteamID;
  if (!userId || userId === SIGNED_OUT_ID) return;

  if (window.__vfIntroShown) return;
  window.__vfIntroShown = true;

  const STARTUP_MOVIE = "/movies/bigpicture_startup.webm";
  // Steam reports face buttons by position: 0 is the bottom button, 3 is the top one
  const PAD = { CONFIRM: 0, TOP: 3 };
  const KEYS = { 32: "confirm", 13: "confirm", 88: "confirm", 89: "top" }; // Space, Enter, X, Y
  const GLYPHS = {
    ps: { confirm: "ps_button_x", top: "ps_button_triangle" },
    xbox: { confirm: "shared_button_a", top: "shared_button_y" },
    // Nintendo labels the bottom button B and the top one X
    switch: { confirm: "shared_button_b", top: "shared_button_x" },
  };
  const KEYCAPS = { confirm: "Space", top: "Y" };
  // Steam turns controller presses into these events on whatever is focused; cancelling them in the capture
  // phase stops Big Picture's navigation from acting on them
  const GAMEPAD_EVENTS = ["vgp_onbuttondown", "vgp_onbuttonup", "vgp_onok", "vgp_oncancel", "vgp_onsecondaryaction", "vgp_onoptions", "vgp_onmenu", "vgp_ondirection"];
  const STYLE_KEY = "vf-pad-style";

  const steam = () => window.opener ?? window;
  const root = document.createElement("div");
  root.id = "vf-intro";
  root.innerHTML = `
    <canvas class="fog"></canvas><canvas class="dust"></canvas>
    <div class="logo">Vintage Fog</div>
    <div class="hint"></div>`;
  const $ = (s) => root.querySelector(s);

  let open = true;
  let stage = "loading"; // loading | movie | title
  let frame = 0;
  let inputMode = "keyboard"; // which prompts to show: keyboard | pad
  let padStyle = readStyle();
  let padHandle = null;
  const hiddenByUs = [];

  // ---------- which controller is this ----------
  // Steam's own footer already knows: it shows glyphs like /steaminputglyphs/ps_button_x.svg
  function styleFromFooter() {
    const src = document.querySelector('.FooterLegend img[src*="steaminputglyphs"]')?.getAttribute("src") ?? "";
    if (/\/ps\d?_/.test(src)) return "ps";
    if (/\/switch/.test(src)) return "switch";
    if (/\/(xbox|sd|shared)/.test(src)) return "xbox";
    return null;
  }

  function readStyle() {
    try { return localStorage.getItem(STYLE_KEY) || "xbox"; } catch (e) { return "xbox"; }
  }

  function learnStyle() {
    const found = styleFromFooter();
    if (!found) return;
    padStyle = found;
    try { localStorage.setItem(STYLE_KEY, found); } catch (e) { /* storage can be unavailable */ }
    renderHint();
  }

  // ---------- scene ----------
  const fog = $(".fog");
  const dust = $(".dust");
  const fogCtx = fog.getContext("2d");
  const dustCtx = dust.getContext("2d");

  function sprite(rgb) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${rgb}, 1)`);
    grad.addColorStop(0.25, `rgba(${rgb}, .55)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return c;
  }
  const sprites = [sprite("150, 205, 225"), sprite("120, 175, 205"), sprite("240, 225, 190")];

  const motes = Array.from({ length: 420 }, () => {
    const z = Math.pow(Math.random(), 1.6); // most motes are small and far away
    return {
      x: Math.random(), z, lane: (Math.random() - 0.5) * 2,
      speed: 0.00002 + z * 0.00009, phase: Math.random() * 6.28,
      sprite: sprites[Math.random() < 0.12 ? 2 : Math.random() < 0.5 ? 0 : 1],
    };
  });
  const blobs = [
    { x: 0.2, y: 0.7, r: 0.55, sx: 0.00007, sy: 0.00009, c: "29, 74, 92", a: 0.55 },
    { x: 0.7, y: 0.35, r: 0.5, sx: 0.00009, sy: 0.00006, c: "43, 90, 106", a: 0.45 },
    { x: 0.5, y: 0.6, r: 0.45, sx: 0.00005, sy: 0.00011, c: "20, 58, 76", a: 0.5 },
    { x: 0.85, y: 0.15, r: 0.35, sx: 0.00012, sy: 0.00007, c: "200, 185, 150", a: 0.22 },
  ];

  function drawFog(t) {
    const w = (fog.width = 320), h = (fog.height = 180);
    fogCtx.clearRect(0, 0, w, h);
    fogCtx.globalCompositeOperation = "lighter";
    blobs.forEach((b, i) => {
      const x = (b.x + Math.sin(t * b.sx + i) * 0.22) * w;
      const y = (b.y + Math.cos(t * b.sy + i * 2) * 0.2) * h;
      const g = fogCtx.createRadialGradient(x, y, 0, x, y, b.r * w);
      g.addColorStop(0, `rgba(${b.c}, ${b.a})`);
      g.addColorStop(1, `rgba(${b.c}, 0)`);
      fogCtx.fillStyle = g;
      fogCtx.fillRect(0, 0, w, h);
    });
  }

  function drawDust(t) {
    const w = (dust.width = dust.clientWidth), h = (dust.height = dust.clientHeight);
    dustCtx.clearRect(0, 0, w, h);
    dustCtx.globalCompositeOperation = "lighter";
    for (const m of motes) {
      m.x = (m.x + m.speed * 16) % 1;
      // a slanted ribbon that rises left to right and sways slowly
      const ribbon = 0.7 - m.x * 0.32 + Math.sin(m.x * 5 + t / 5200 + m.phase * 0.2) * 0.05;
      const y = (ribbon + m.lane * (0.05 + m.z * 0.16)) * h;
      const size = (4 + m.z * 38) * (w / 1920);
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(m.phase + t / (1100 + m.z * 900)));
      dustCtx.globalAlpha = (0.2 + (1 - m.z) * 0.5) * twinkle;
      dustCtx.drawImage(m.sprite, m.x * w - size / 2, y - size / 2, size, size);
    }
    dustCtx.globalAlpha = 1;
  }

  function loop(t) {
    if (!open) return;
    drawFog(t);
    drawDust(t);
    frame = requestAnimationFrame(loop);
  }

  // ---------- prompts ----------
  function prompt(action, label) {
    const glyph = inputMode === "pad" && GLYPHS[padStyle]
      ? `<img src="/steaminputglyphs/${GLYPHS[padStyle][action]}.svg" alt="">`
      : `<kbd>${KEYCAPS[action]}</kbd>`;
    return `<span>${glyph}${label}</span>`;
  }

  function renderHint() {
    const items = [prompt("confirm", "Continue")];
    if (window.__vfIntro?.accounts) items.push(prompt("top", "Switch account"));
    $(".hint").innerHTML = items.join("");
  }

  // ---------- flow ----------
  function startScene() {
    root.querySelector("video")?.remove();
    stage = "title";
    root.classList.add("scene");
    frame = requestAnimationFrame(loop);
    setTimeout(() => root.classList.add("logo-in"), 900);
    setTimeout(() => root.classList.add("logo-out"), 5600);
    setTimeout(() => {
      renderHint();
      root.classList.add("prompt");
    }, 2200);
  }

  function playMovie() {
    stage = "movie";
    const video = document.createElement("video");
    video.src = location.origin + STARTUP_MOVIE;
    video.autoplay = true;
    video.onended = video.onerror = startScene;
    root.prepend(video);
  }

  // Big Picture hides behind the intro and is taken out of layout, so a button press can't reach
  // whatever Steam has focused underneath. It comes back when the intro closes.
  function parkBigPicture() {
    for (const el of document.body.children) {
      if (el === root || el.tagName === "SCRIPT") continue;
      hiddenByUs.push([el, el.style.display]);
      el.style.display = "none";
    }
  }

  function restoreBigPicture() {
    for (const [el, display] of hiddenByUs) el.style.display = display;
    hiddenByUs.length = 0;
  }

  function enter() {
    if (!open) return;
    open = false;
    cancelAnimationFrame(frame);
    padHandle?.unregister?.();
    window.removeEventListener("keydown", onKey, true);
    GAMEPAD_EVENTS.forEach((name) => window.removeEventListener(name, swallow, true));
    // the release of the key that closed the intro must not reach whatever Big Picture has focused
    setTimeout(() => {
      window.removeEventListener("keyup", swallow, true);
      window.removeEventListener("keypress", swallow, true);
    }, 500);
    restoreBigPicture();
    root.classList.add("leaving");
    setTimeout(() => root.remove(), 1000);
  }

  // Steam's own chooser handles saved passwords and sign-in, so just send the user there
  function switchAccount() {
    steam().SteamClient.User.RestartToUserChooser();
  }

  function act(action) {
    if (action === "confirm") {
      if (stage === "movie") startScene();
      else if (stage === "title") enter();
    } else if (action === "top" && stage === "title" && window.__vfIntro?.accounts) {
      switchAccount();
    }
  }

  // ---------- input ----------
  function setMode(mode) {
    if (mode === inputMode) return;
    inputMode = mode;
    if (stage === "title") renderHint();
  }

  function swallow(e) {
    e.preventDefault();
    e.stopPropagation();
  }

  function onKey(e) {
    swallow(e);
    setMode("keyboard");
    const action = KEYS[e.keyCode];
    if (action) act(action);
  }

  // controller buttons arrive from Steam Input, not from the browser's gamepad API
  function onPad(controller, button, pressed) {
    if (!open) return;
    setMode("pad");
    setTimeout(learnStyle, 300); // Steam swaps its footer glyphs to the controller's style right after input
    if (!pressed) return;
    if (button === PAD.CONFIRM) act("confirm");
    else if (button === PAD.TOP) act("top");
  }

  // ---------- start ----------
  function mount() {
    document.body.appendChild(root);
    parkBigPicture();
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", swallow, true);
    window.addEventListener("keypress", swallow, true);
    GAMEPAD_EVENTS.forEach((name) => window.addEventListener(name, swallow, true));
    root.addEventListener("click", () => act("confirm"));
    padHandle = steam().SteamClient?.Input?.RegisterForControllerInputMessages(onPad);
    if (styleFromFooter()) {
      inputMode = "pad";
      learnStyle();
    }
    // the option files in intro/ set their flags a moment after this script runs
    setTimeout(() => (window.__vfIntro?.movie ? playMovie() : startScene()), 400);
  }

  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
