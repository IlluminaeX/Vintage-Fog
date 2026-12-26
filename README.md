# Vintage Fog

Foggy teal backdrop, film grain, glass panels and soft sepia highlights for Steam (Millennium theme).

## Install and update

1. Close Steam. Make sure [Millennium](https://steambrew.app) is installed.
2. Download the latest `Vintage-Fog.zip` from [Releases](https://github.com/IlluminaeX/Vintage-Fog/releases/latest) and extract it so that `skin.json` sits in `<Steam>/steamui/skins/Vintage Fog/` (or `<Steam>/millennium/themes/Vintage Fog/`, matching where your other themes live).
3. Start Steam, open Millennium settings > Themes and pick Vintage Fog.

`skin.json` carries the `github` owner/repo so Millennium can check this repository for new versions. Each release bumps `version` in `skin.json` and publishes a tag of the same number, e.g. `v0.8.1`.

## Folder layout

| Folder | What's in it | Loaded |
|---|---|---|
| `skin.json` | Theme manifest: which file goes into which window, and the settings | always |
| `Core/` | Shared by every window: `colors.css` (root colors), `tokens.css` (the `--vf-*` variables), `widgets.css` (scrollbars, sliders, checkboxes, dialogs), `animations.css`, `grey-lift.js` | always |
| `Main Design/Library/` | Main Steam window (library, game pages, top bar) | always |
| `Main Design/Top Bar/` | Top bar icons | always |
| `Main Design/Store and Community/` | `webkit.css` / `webkit.js`: store and community web pages | always |
| `Main Design/Friends and Chat/` | Friends list and chat windows | always |
| `Main Design/Menus/` | Right-click menus, dropdowns, tray menu, Steam menu | always |
| `Main Design/Dialogs/` | Popup dialogs and notification toasts | always |
| `Big Picture/` | Big Picture mode and the in-game overlay; `Intro/` is the title screen | always / by setting |
| `Settings/Appearance/` | Files behind the Appearance tab options | by setting |
| `Settings/Layout/` | Files behind the Layout tab options | by setting |
| `Backups/` | Old copies, grouped by the file they back up. Never loaded; safe to delete | never |

## Rules for keeping it tidy

- A new always-on file goes in the `Main Design/` (or `Core/`) folder for the window it styles, and gets a line in `skin.json` `Patches`.
- A new optional file goes in `Settings/<tab name>/`, named after what it does, and is referenced only from its setting in `skin.json` `Conditions`.
- Before editing a file, copy it to `Backups/<file name without extension>/<name>.before-<change>.<ext>`. Nothing else goes in the root.
- `@import` paths are relative to the importing file (`../../Core/animations.css?v=9`). Bump `?v=` when `animations.css` changes so Steam doesn't serve a cached copy.
- After moving or renaming a file, update every path in `skin.json` and every `@import`, then restart Steam.
- LuaTools markers (library pills, store Play Now box) are not part of the theme. They live in the LuaTools Tools plugin (`millennium/plugins/luatools-tools`). The theme only styles LuaTools' own store header buttons.
- Shared controls have one canonical style. Checkboxes: the "Checkboxes: one look and behaviour everywhere" block (plus the "newer design-system checkbox" block after it), kept identical at the end of `Core/widgets.css` (client windows) and `webkit.css` (web pages). Change both together; give a checkbox that must keep Steam's look the class `vf-cb-skip`.
- Buttons are rounded squares, never pills or circles: use `var(--vf-btn-radius, 8px)`, or `var(--vf-btn-radius-sm, 5px)` for buttons under about 22px tall (both in `Core/tokens.css`). Tags, badges, text fields, sliders, toggles and progress bars keep their round shape.
- Buttons whose label starts with "Decline" are tagged `data-vf-decline` by the same script at the end of `Core/grey-lift.js` and `webkit.js` (keep the two identical) and turned red in `Core/widgets.css`.
- Game logos (three on/off settings in the Appearance tab: "Game logos: Game Card" on, "Game List" off, "Store Page" on): `libraryroot.custom.js` (block "Game logos") swaps a game's name for its logo. Each setting loads one file from `Settings/Appearance/` (`game-logos-card.css`, `game-logos-list.css`, `store-logo.css`) that sets `--vf-game-logos-card` / `--vf-game-logos-list` / `--vf-store-logo` to 1; the script reads those. The logo address comes from `window.opener.appDetailsStore.GetLogoImages()`, so custom logos work, and the script crops each logo to its artwork (Steam's logo files have empty margins). Store pages can't see the client's artwork, so `webkit.js` asks the library window for the address over Steam's browser bridge (`SteamClient.BrowserView` message) and the library window answers only when the Store Page setting is on.

## Changelog

- 0.8.8: faster theme (sheets are loaded in a form Chrome can index, Big Picture no longer restyles the whole page on every focus change, menus get themed sooner after entering Big Picture); Big Picture Steam menu and Quick Access slide in smoothly together with their glass; home page scrolling no longer gets stuck; Friends tab Favorites cards, demo banner, Play and tag buttons, card outlines and dividers restyled; in-game overlay menu keeps its normal size; assorted store, library and friends fixes. The "Hide Global Stats" option was removed from the theme.
- 0.8.7: Circular option audit, Hide Global Stats option, achievements window corners and gold bars, themed "Exit game?" popup, Big Picture Power menu (gold hover, red for Turn Off/Restart/Sign Out/Exit Steam, gold group dividers, spaced buttons), Big Picture search text visible after a mouse click, Big Picture lag fixes.
- 0.8.6: connected double-discount pills (small dimmed old-% pill tucked behind the real one with a thin grey slanted strike) on the wishlist, search suggestions and search results; Augmented Steam filter rows themed; Library size buttons and Settings scrollbar fixes; profile background dots no longer doubled; rounded "No matching files" box; CSS cleanup.
- 0.8.5: Big Picture fixes, Workshop pages themed (Properties mod list, subscribe bar, Popular Discussions in gold, "Calculate Total Size" popup, collection create and edit pages), overlay and library tweaks.

- 0.8.4: achievements page (toggles in gold, no opaque rows or step in the list, hidden-achievement cards no longer overlap text on hover, smoother scrolling), What's New settings window themed, Downloads legend colors, game-page achievement feed themed, gold on/off look for the library sort and ready-to-play buttons, collections page grey removed.
- 0.8.3: fixes for Steam's December client update (library home background at every window size, menu hover highlight, Downloads graph legend and drag styling, bottom download bar in gold); round pagination dots and themed arrows on the store, Special Offers popout fixes, What's New card arrow, Uninstall dialog fits without a scrollbar, "New to library" and scroll-to-top pills follow the button shape.
- 0.8.2: restyled overlay windows (Achievements, Recordings & Screenshots, Controller Settings with the Edit Layout page and binding picker); Yes/No review thumbs now match review tiles; close-button X centred; Recordings toolbar hover and loading tiles.
- 0.8.1: test release to check Millennium auto-update.
