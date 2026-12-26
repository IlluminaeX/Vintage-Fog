// Vintage Fog - faster styling in every Steam window.
// Millennium turns each readable Steam class in the theme into a list of its possible hashed names:
//   .Library .GameName  ->  :is(.Library, .Bxv-rzq11qA-) :is(.GameName, .C9cE9uWl2lM-, .bNGFzJt9CmI-, ...)
// Chrome sorts rules by plain class names so it can skip the ones that can't apply. It can't do that with such lists, so it tested
// hundreds of rules on every single element, and pages and menus took several times longer to style than in plain Steam.
// Here the lists are written out as plain selectors (".Library .GameName, .Library .C9cE9uWl2lM-, ..."): the same elements, the same
// specificity and the same order, so nothing looks different.
(function () {
  if (window.__vfFastSelectors) return;
  window.__vfFastSelectors = true;

  const MOST = 48; // a selector is never written out into more than this many
  const PLAIN = /^\.(?:[\w-]|[^\x00-\x7f]|\\.)+$/;

  // calls each(char, index, depth) for the characters outside quotes and escapes
  const read = (text, each) => {
    let depth = 0;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === "\\") { i++; continue; }
      if (c === '"' || c === "'") { i = text.indexOf(c, i + 1); if (i < 0) return; continue; }
      if (c === ")" || c === "]") depth--;
      each(c, i, depth);
      if (c === "(" || c === "[") depth++;
    }
  };

  const split = (text) => {
    const parts = []; let from = 0;
    read(text, (c, i, depth) => { if (c === "," && !depth) { parts.push(text.slice(from, i).trim()); from = i + 1; } });
    parts.push(text.slice(from).trim());
    return parts;
  };

  // the :is(...) lists of plain class names in a selector, as [start, end, names, is it in the last part]
  // Only plain names: they all weigh the same, so writing them out can't change which rule wins.
  const listsIn = (sel) => {
    const lists = []; let open = -1, part = 0;
    read(sel, (c, i, depth) => {
      if (depth) return;
      if (c === "(") open = sel.slice(i - 3, i) === ":is" ? i : -1;
      else if (c === ")" && open >= 0) {
        const names = split(sel.slice(open + 1, i));
        if (names.length > 1 && names.every((n) => PLAIN.test(n))) lists.push([open - 3, i + 1, names, part]);
        open = -1;
      } else if (/[\s>+~]/.test(c)) part = i;
    });
    return lists.map(([a, b, names, p]) => [a, b, names, p === part]);
  };

  const writeOut = (sel) => {
    let lists = listsIn(sel);
    if (!lists.length) return [sel];
    // the last part matters most, then the shortest lists
    lists = lists.sort((x, y) => y[3] - x[3] || x[2].length - y[2].length);
    let count = 1; const use = [];
    for (const l of lists) if (count * l[2].length <= MOST) { count *= l[2].length; use.push(l); }
    let out = [sel];
    for (const [a, b, names] of use.sort((x, y) => y[0] - x[0])) out = out.flatMap((s) => names.map((n) => s.slice(0, a) + n + s.slice(b))); // right to left, so positions stay valid
    return out;
  };

  const rewrite = (rules) => {
    for (const rule of rules) {
      if (rule.selectorText && rule.selectorText.includes(":is(")) {
        const before = split(rule.selectorText), after = before.flatMap(writeOut);
        if (after.length !== before.length) rule.selectorText = after.join(", ");
      }
      if (rule.cssRules && rule.cssRules.length) rewrite(rule.cssRules);
    }
  };

  // A sheet can only be edited when loaded with crossorigin, so each theme sheet gets an edited copy right after it, and the original
  // is switched off once the copy is ready: never a moment without styles. The original stays in the page, because Millennium
  // and the Big Picture script look for it, and the copy goes when it does.
  const CHECK_MS = 2000;
  const copies = new Map(); // original link -> { copy, sheet: the original's sheet the copy was made from, ready }
  const handle = (link) => {
    if (link.dataset.vfCopy !== undefined || !/\/themes\/Vintage%20Fog\//i.test(link.href) || !link.sheet) return;
    const old = copies.get(link);
    if (old && old.sheet === link.sheet) return;
    const copy = link.cloneNode();
    const entry = { copy, sheet: link.sheet, ready: false };
    copy.removeAttribute("id");
    copy.dataset.vfCopy = "";
    copy.crossOrigin = "anonymous";
    copy.onload = () => {
      // keep the original if anything goes wrong. (Imported sheets stay as they are: Chrome doesn't let a script edit them.)
      try { rewrite(copy.sheet.cssRules); } catch (e) { return copy.remove(); }
      if (!link.isConnected || copies.get(link) !== entry) return copy.remove();
      entry.ready = true;
      if (link.sheet) link.sheet.disabled = true;
      if (old) old.copy.remove();
    };
    copy.onerror = () => copy.remove();
    copies.set(link, entry);
    link.after(copy);
  };

  // Chrome doesn't always announce a sheet that was reloaded in place, so the state is also checked now and then
  const check = () => {
    for (const [link, { copy, sheet, ready }] of copies) {
      if (!link.isConnected) { copies.delete(link); copy.remove(); }
      else if (link.sheet && link.sheet !== sheet) handle(link);
      else if (ready && link.sheet && !link.sheet.disabled) link.sheet.disabled = true;
    }
  };

  const start = () => {
    if (!document.head) return setTimeout(start, 10);
    document.addEventListener("load", (e) => { if (e.target.tagName === "LINK") handle(e.target); }, true);
    document.querySelectorAll('link[rel="stylesheet"]').forEach(handle);
    new MutationObserver(check).observe(document.head, { childList: true });
    setInterval(check, CHECK_MS);
  };
  start();
})();
