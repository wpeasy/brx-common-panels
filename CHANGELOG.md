# Changelog

All notable changes to `brx-common-panels` (the shared, collision-free dock manager for Bricks Builder add-ons — `window.BRX_Common.panels`) will be documented in this file.

This package lives in-tree at `packages/brx-common-panels/` inside the `ab-bricks-productivity` plugin repo, which is its source of truth. It's automatically mirrored to its own public repo, [wpeasy/brx-common-panels](https://github.com/wpeasy/brx-common-panels), by a GitHub Action on every push to `main` that touches this folder — the mirror publishes whatever is committed here under the version tag in `package.json`, so **every entry below corresponds to a real published tag** on the standalone repo.

## 0.34.1 - 2026-10-07

### Fixed

- **With accordion mode on, the open panel in a dock did not survive a reload.** Panels register one at a time, and the accordion invariant runs after each one. A first arrival that was persisted collapsed sat alone in its dock, so the "never a dock of closed strips" fallback opened it and persisted that. The panel the user had actually left open then arrived and lost to it on dock order, and was persisted collapsed. Each reload repeated it. The fallback's open is now a runtime-only stand-in: it is not persisted, and an open panel that was chosen outranks it. The invariant itself is unchanged; a dock whose panels are all collapsed still shows its first one.

## 0.34.0 - 2026-09-12

### Fixed

- **A collapsed panel could only be dragged by its toggle button's wrapper.** The drag-to-move handle was bound to the panel header, and collapsing shrinks the header to the toggle button alone, so the rest of the strip -- the rotated name tag and the run of the bar past it -- was inert for dragging even though it looks like the thing you should grab. The whole collapsed strip is now the drag handle (the tag is `pointer-events:none`, so those presses land on the panel element, where the listener now also lives), and the strip shows a `grab` cursor. Click-to-expand keeps working: the two gestures were already separated by the movement threshold, and a press on the toggle button still belongs to the button.

## 0.33.0 - 2026-09-12

### Fixed

- **Dock layout was saved per PAGE, not per install, whenever the builder runs on the front end.** `siteScopeSuffix()` hashed the origin plus everything before `/wp-admin`, on the assumption that only the part after `/wp-admin` varies per page. A front-end builder URL (`/some-page/?builder=run`) contains no `/wp-admin`, so the whole page path was hashed and each page got its own layout — panels collapsed on one page and expanded on another, with no way for the user to tell why.

### Added

- **`window.BRX_COMMON_PANELS_SCOPE`** — hosts can supply a stable per-install string (most already have a server-computed site identifier) and the registry will scope its layout key to that instead of guessing from the URL. The location heuristic remains as the fallback for hosts that set nothing, so existing embeds are unaffected.
- When a host adopts the scope, a layout saved under the old location-derived key for the CURRENT page is adopted once, so upgrading does not reset the user's docks to defaults.

## [0.35.0] - 2026-11-27

### Added
- **Handle tooltips.** Dock bars and the dividers between panels now say what they do on hover ("Drag to resize, click to collapse", "Click to collapse" when locked, "Click to expand" when collapsed, "Drag to resize panels"). The tooltip opens toward the content, never toward the screen edge: a left dock's bar opens it to the right, a right dock's to the left, a bottom dock's above, a top dock's below. It follows the pointer along the handle and hides on press.
- **`window.BRX_Common.tooltip.attach(el, text, side)`**: the tooltip is a single element in `document.body`, positioned from the target's rectangle at z-index 10006, so no ancestor's `overflow:hidden` or stacking context can clip or hide it (the builder preview clips its children and paints the canvas over a dock). Hosts use it for their own handles.
- **`panels.setLabels(partial)`** overrides the handle tooltip text, for translation.
- **`--brx-common-handle-hover`** (and `--brx-common-handle-hover-text` for the chevron) set the hover colour of dock bars and dividers, so a host can keep it apart from other drag handles; both fall back to the builder accent as before. `--brx-common-tip-bg` / `--brx-common-tip-fg` colour the tooltip.

## [Unreleased]

---

## [0.32.0] - 2026-09-01

### Changed
- **Accordion mode is now an invariant, not just a click handler.** It previously enforced "one open panel per dock" only when a panel was EXPANDED — which covers the gesture that motivated the mode and nothing else. Every other way a dock's membership changes could leave two panels open in one dock, so the setting appeared to lapse exactly when the layout changed under it. It is now re-applied on a DnD move (both the source and target dock), on a panel being shown or hidden, on a panel registering, and on one being unregistered.
- **A dock holding any visible panel now shows exactly one expanded panel, not merely at most one.** A dock left with everything collapsed gets its first panel opened, so it is never a row of closed strips with nothing to read. The threshold is one panel rather than two on purpose: closing the open panel of a two-panel dock — which the ✕ does, since it hides by default — leaves a single closed strip, and that is the most ordinary sequence there is. This does not stop a lone panel being collapsed deliberately, because collapsing is not a membership change and never triggers the invariant.
- **Switching accordion mode ON now applies the layout immediately.** This reverses the original behaviour, which deliberately left existing panels alone on the reasoning that collapsing panels a user had deliberately open, as a side effect of ticking a settings box, would be a surprise. In practice the opposite surprised people more: the box was ticked, two panels stayed open, and the setting looked broken. Ticking it is a request for the layout it describes.

Which panel stays open: the first one already expanded, falling back to the first panel in the dock. Preferring an already-open panel means an arriving panel does not steal focus from whatever you were reading, and the choice survives a reload, since the persisted expanded panel is the one kept.

**Interaction worth knowing:** with `setDockAutoCollapse` also on, a dock holding more than one panel can no longer auto-collapse, because accordion keeps one panel open and auto-collapse only fires when every panel is closed. Single-panel docks are unaffected, and the dock bar still collapses a multi-panel dock directly.

---

## [0.31.0] - 2026-08-24

### Fixed
- **The layout key is now site-scoped**, so two WordPress installs sharing one browser origin (a subdirectory Multisite, or anything else proxied under one domain) no longer overwrite each other's dock layout — whichever install last resized or collapsed a panel used to silently win for both. This package has no WordPress-side dependencies, so the key is derived purely from `window.location` (the origin plus whatever precedes `/wp-admin` in the path), rather than a server-computed value the way a consumer plugin's own settings are scoped.
- A one-time adoption of the pre-scoping key means an existing install's dock layout carries over rather than resetting to defaults on upgrade.

---

## [0.30.0] - 2026-08-23

### Changed
- **A top/bottom dock now fits five panels per row, up from three.** The low cap dated from before panels could collapse individually: with four open panels every one of them was too narrow to use, so wrapping to a second row was the lesser evil. Per-panel collapse (0.21.0) answers that differently — a panel you are not using costs a 30px strip rather than its full share — so the row can hold more and you shrink what you are not reading.
- This is still a **count**, not a width. Wrapping by available space is the better model, but it is not a constant change: divider-resize and cross-dock drag are both built around fixed rows, and a divider landing on a wrap boundary has nothing to redistribute.

---

## [0.29.0] - 2026-08-22

### Changed
- **A collapsed strip now carries a border and a 1px margin**, replacing the divider that used to separate it. With dividers hidden beside collapsed panels in 0.28.0 the strips met flush and read as one block, so a neighbour was only findable by its label.
  - The margin is axis-agnostic on purpose: 1px on every side gives 2px between two adjacent strips whichever way the dock lays them out, so it needs no top/bottom-vs-side branch.
  - The border is absorbed by the fixed strip extent rather than widening it, since panels are already `box-sizing: border-box`.
  - It picks up the accent on hover along with the fill, so the whole strip reads as one target.

---

## [0.28.0] - 2026-08-22

### Changed
- **Collapse and expand are now INSTANT — the flex-basis transition is gone.** It read as clunky rather than smooth: a dock reflows its whole row around the animating panel, so the movement was never just the one element.
  - This deletes machinery rather than adding any. The animation needed to measure the current extent, apply the destination to measure the target, snap back, force a reflow, transition between the two numbers, then hand the panel back to the flex algorithm on `transitionend` with a timeout fallback for when the transition never starts. All of it existed to work around `flex-grow` being un-animatable when the item is the only one growing.
  - `animatePanelExtent()` becomes `applyPanelExtent()`: collapsed gets the fixed strip basis, expanded goes straight back to `panelFlex()` so it resumes its weighted share and keeps responding to dock resizes.
  - The colour tint on a collapsed strip keeps its own short transition — that is a hover affordance, not a layout change.

### Fixed
- **Dividers beside a collapsed panel are hidden.** A divider drags the PAIR either side of it; a collapsed panel is pinned to a fixed basis, so if either neighbour is collapsed there is nothing to redistribute. The handle was inert and advertised a resize with an `ew-resize` cursor anyway. Complements 0.26.0, which covered the dock's own bar but not the dividers between panels.
  - Resolved from the DOM, not the registry: dividers are POSITIONAL, so what matters is which panels currently sit either side — something `repackRows()` can change without any panel's own state changing.

---

## [0.27.0] - 2026-08-22

### Changed
- **A collapsed panel now looks clickable.** Since 0.25.0 the whole strip expands on click, but it was styled exactly like an inert edge — a muted wash of Bricks' accent at rest, the full accent on hover, now says so.
  - **Mixed against the panel background, not `transparent`.** Mixing to transparent leaves the strip translucent, so whatever sits behind the dock bleeds through and the tint shifts with it.
  - **Hover text is `--builder-color-accent-inverse`, never a hardcoded dark.** Bricks' accent is yellow, where the usual light-on-accent answer is unreadable; Bricks already solved that pairing, so reusing its token keeps a re-themed builder legible. The rotated name tag inherits, so it flips with the strip.

---

## [0.26.0] - 2026-08-22

### Changed
- **A dock whose only visible panel is collapsed no longer offers a resize handle.** Its extent is pinned to the 30px collapsed strip, so dragging the bar moved nothing — the handle advertised a resize that could not happen, complete with an `ns-resize` / `ew-resize` cursor.
  - The bar stays and keeps its click, which still collapses/expands the dock. Only the DRAG is locked, and the cursor drops to `pointer` so it stops promising otherwise. The `aria-label` loses its "(drag to resize)" half to match.
  - **Only when exactly ONE panel is visible.** With two or more, at least one can be expanded, so the dock still has a real extent to drag even while this particular panel is collapsed.
  - A drag attempt degrades to a click rather than dying: the press still registers, so releasing toggles the dock.
  - Re-evaluated from `emitChange()`, which already runs on register / unregister / collapse / move / hide — exactly the set that can change the answer. No new observer.

---

## [0.25.0] - 2026-08-21

### Changed
- **A collapsed panel expands when you click anywhere on its strip**, not only on the small toggle arrow. Collapsed, a panel is a 30px sliver, and the arrow was a tiny target beside a large, obviously-panel-shaped area that did nothing.
  - **The rotated name tag was the worst of it** — it reads as the label of something clickable. It already carried `pointer-events:none`, so presses on it fall through to the panel element. That is why the listener is on the PANEL rather than the header: the tag is a SIBLING of the header, so header-bound handlers never saw those clicks at all.
  - **Expand only.** Making the whole header a toggle while EXPANDED would fight the drag-to-move gesture that already owns it, and would collapse a panel whenever someone clicked its chrome to bring it forward.
  - **Click and drag stay distinct** via the same 3px slop the dock bar uses, so dragging a collapsed panel to another dock still works — the press that begins a drag must not also expand it on release. The release re-checks the panel is still collapsed, since a drag may have re-docked it in the meantime.
  - Controls inside the strip keep their own clicks (`isInteractiveTarget`), so the toggle arrow behaves exactly as before.

---

## [0.24.0] - 2026-08-21

### Added
- **Dock auto-collapse — a dock collapses once every panel in it is collapsed, and re-opens as soon as one does.** `panels.setDockAutoCollapse(enabled)` / `panels.isDockAutoCollapse()`. Off by default.
  - Routes through the SAME `setDockCollapsed` the dock bar's click-to-collapse uses, so an automatic collapse is indistinguishable from a manual one — same DOM, same persistence, same `onCollapseChange` notification to every panel in the dock.
  - **One idempotent call covers both directions.** `setDockCollapsed` no-ops when the state already matches, so passing "are they all collapsed?" straight through collapses on the last panel closing and expands on the first re-opening, with no separate branch for each.
  - **Evaluated only on the outermost collapse call**, so with accordion mode also on it sees the settled result rather than the moment mid-cascade where every sibling is collapsed and the expanding panel has not been applied yet — which would collapse the dock and immediately reopen it.
  - **A dock with no visible panels is left alone.** It is already `display:none`, and "all zero panels are collapsed" is vacuously true, which would otherwise persist a collapsed state for an empty dock.

### Notes
- Host-owned and not persisted by the registry, the same arrangement as `setAccordionMode` and `setEnabledPositions`.
- Switching it on collapses nothing immediately; it takes effect on the next panel collapse.

---

## [0.23.0] - 2026-08-21

### Added
- **Accordion mode — expanding a panel collapses the others in the same dock.** `panels.setAccordionMode(enabled)` / `panels.isAccordionMode()`. Off by default, so nothing changes for an existing consumer that never calls it.
  - **Scoped to the dock**, not the whole registry: a panel expanding in the bottom dock leaves a side dock's panels alone. Docks are independent surfaces, and collapsing across them would make the mode unusable for anyone who docks on two edges.
  - **Only EXPANSION triggers it.** That is what makes the recursion safe rather than merely guarded — every cascaded call collapses, and a collapse never re-enters the branch.
  - **Siblings collapse BEFORE the panel expands**, so a dock never momentarily holds two expanded panels. On a top/bottom dock the panels share a width budget, so doing it the other way reflows the row twice and reads as a jump.
  - **One `change` event per gesture**, not one per panel touched: the cascaded calls suppress their own emit and the expanding panel emits once at the end, covering the group.
  - **Hidden panels are skipped** — a hidden panel has no visible extent to reclaim, and collapsing it would persist a state change the user never saw.

### Notes
- **Host-owned and deliberately NOT persisted here**, the same arrangement as `setEnabledPositions`: it mirrors a setting the host already stores with its own preferences, and persisting it in the registry too would give one preference two homes that could disagree.
- **Switching it on collapses nothing immediately.** It changes what the next expand does. Collapsing panels the user had deliberately open, as a side effect of ticking a settings box, would be a surprise rather than a feature.

---

## [0.22.0] - 2026-08-19

### Changed
- **The panel title is no longer rendered in the header.** Panels are narrow and their headers already carry the controls that matter; a repeated name was the least useful thing competing for that space. It was inconsistent too — a panel supplying its own `header` never showed one, so one panel had a visible label while its neighbour did not.

### Added
- **The name now appears in the two places it earns its room**, identically for every panel:
  - **Expanded** — as the collapse button's tooltip, so the arrow keeps conveying the action while the tooltip says which panel it belongs to. The ARIA label still states the verb, plus `aria-expanded`.
  - **Collapsed** — as a tag along the collapsed strip, rotated to run down it in a top/bottom dock and flat in a side dock. It uses `writing-mode` rather than a `rotate()` transform, so the box sizes to the rotated text instead of overflowing its own.
- Both read the SAME stored title, so a panel with a bespoke header behaves exactly like one that passes `title`.

### Notes
- The tag is a sibling of the header, not a child, so it can never disturb the layout of a panel that supplies its own — and as a direct child of the panel root it is free to fill the collapsed strip. It is absolutely positioned rather than laid out in the flex column: the strip is only 30px on its short axis, so competing with the header for flex space would leave it a few pixels.
- `panelTitle()` still falls back to reading the header when a panel passes no `title`, so `list()` (and any host UI built on it) is unaffected.

---

## [0.21.0] - 2026-08-18

### Added
- **Per-panel collapse.** Every docked panel now carries an expand/collapse button at the far left of its header, and collapses to just that header strip — independently of the dock it lives in. `setCollapsed()` has always collapsed the whole DOCK (every panel in it at once); this is the missing per-panel equivalent.
  - The panel shrinks along the axis its dock lays panels out on: **width** in a top/bottom dock, where panels sit side by side in a row; **height** in a left/right dock, where they stack in a column. The arrow follows that axis — `◂`/`▸` in a top/bottom dock, `▴`/`▾` in a side dock — and is re-pointed automatically when a panel is dragged between docks of different axes.
  - The expanded size is remembered. Collapsing swaps the panel's flex declaration from its weight (`<w> 1 0`) to a fixed strip (`0 0 30px`) and leaves the weight untouched, so expanding restores exactly the size it had. A divider resize no longer records a collapsed panel's measured ~30px as its weight, which would otherwise have made it reopen as a sliver.
  - State persists per panel id (`selfCollapsed`), deliberately in its own field rather than folded into `width` for the same reason.
  - Transitions `flex-grow`/`flex-basis` with `ease-out`, suppressed during a panel drag or a divider resize (where every frame sets flex directly and easing would lag the pointer) and under `prefers-reduced-motion`.
- **API**: `panels.setPanelCollapsed(idOrEl, collapsed)` / `panels.isPanelCollapsed(idOrEl)`, the same pair on the panel handle, `defaultPanelCollapsed` on `register`/`create`, and `panelCollapsed` on `PanelInfo`.

### Removed
- **The `⠿` drag grip.** It carried no listener of its own — `wireHeaderDrag()` has always made the WHOLE header the drag handle, with an `isInteractiveTarget` guard so header controls still work — so it was decoration occupying the most reachable corner of every panel. That slot now holds the collapse button. Two comments in the source claimed the grip was "the ONLY drag handle"; they were wrong, and are gone with it.
- Consumers who hid the grip with their own CSS override (the plugin's CSS Panel did) can drop that rule; the element no longer exists.

### Fixed
- `VERSION` in the source read `0.20.0` while `package.json` said `0.20.2`. Both now agree, so `panels.version` reports the published tag.

---

## [0.20.2] - 2026-07-21

### Changed
- The dock chrome bar (the collapse/resize strip on a dock's iframe-facing edge) now highlights to Bricks' own accent colour (`var(--builder-color-accent)`) on hover, matching the existing hover treatment on the between-panel resize dividers — previously it stayed a flat grey with no hover feedback at all.

---

## [0.20.1] - 2026-07-14

### Fixed
- The panel template's header/footer strip (`create()`'s header/footer slots) and the drag-ghost indicator were hardcoded to Bricks' fixed `--bricks-bg-dark`/`--bricks-color-light` brand tokens, so they stayed dark even when Bricks Builder itself was switched to Light mode. Swapped for `--builder-bg-2`/`--builder-color` — Bricks' own light/dark-reactive tokens (already used for the panel body background) — so the header now follows the builder's own mode toggle like the rest of the panel does.

---

## [0.20.0] - 2026-07-11

### Fixed
- Bricks Builder's own scale-to-fit (`transform: scale(h)` on `#bricks-builder-iframe-wrapper`, applied when the active breakpoint/preview width doesn't fit the available space) was double-shrinking the canvas whenever a dock was present, leaving whitespace to the right/bottom of the preview. Root cause: Bricks computes `width`/`height`/`transform` as one self-consistent set, sized against `$_state.previewWrapperWidth`/`previewWrapperHeight` — but those are measured off `#bricks-preview`'s own (dock-unaware) box, so this registry's `!important` grid sizing was re-clipping a box Bricks had already sized for a *different* (too-generous) budget, then Bricks' stale `transform` shrank what was left a second time.
- Fixed by feeding Bricks the true, dock-aware `previewWrapperWidth`/`previewWrapperHeight` (outer box minus live dock width/height) whenever dock layout changes, so Bricks' own scale math is correct for the real space — and by standing the registry's own `width`/`height`/`max-width` override down (via a `data-brx-scaled` attribute) exactly while Bricks is actively scaling, so its now-correct output renders unmodified. Native scale-to-fit (including a user's manually-set scale %) keeps working in every case, docked or not.

---

## [0.19.1] - 2026-07-05

### Fixed
- Bricks Builder's own Style Manager "Preview" toggle (which teleports the SAME preview iframe into the Style Manager popup via an inline fixed-position/height/scale style, marked by a `canvas-preview-active` class on `#bricks-preview`) was having its layout stomped by this registry's `!important` grid + `height:auto` rules — collapsing the Style Manager preview to a near-zero height. Both the grid-display rule and the wrapper height/width rule are now scoped with `:not(.canvas-preview-active)`, a pure-CSS ancestor guard using the exact class Bricks itself already toggles. No JS/observer changes needed — normal main-canvas docking is unaffected.

---

## [0.19.0] - 2026-06-26

### Added
- The registry now owns panel close (hide/show + persistence) instead of leaving it to the consumer. `create()` gains `closable?: boolean` (shows the ✕; defaults to `true` when `onClose` is set) and `closeMode?: 'hide' | 'destroy'` (default `'hide'`). A `'hide'` ✕ calls `setHidden(true)` — the panel stays registered and its hidden state persists across reloads; `'destroy'` is the old `unregister()` + remove.

### Changed
- `onClose` is now a side-effect hook (cleanup/logging) only — it runs before the registry acts and must not implement its own persistence.

**Breaking-ish:** an `onClose`-only panel that previously expected the ✕ to destroy the panel now hides it instead — pass `closeMode:'destroy'` explicitly for the old behaviour.

---

## [0.18.1] - 2026-06-26

### Fixed
- "Ready" now correctly means the DOM wrapper actually exists. `register()` was silently no-opping (returning `null`) when `#bricks-builder-iframe-wrapper` / `#bricks-preview` weren't in the DOM yet at script-eval time, and both the `onReady` queue drain and the `brx-common:ready` event fired at install regardless — so a consumer's `create()`/`register()` inside an `onReady` callback could silently fail with an empty `list()` and no error. Both are now deferred until the wrapper actually appears (via the same boot `MutationObserver` that injects the stylesheet), guaranteeing a dock exists to attach to.

---

## [0.18.0] - 2026-06-26

### Added
- A load-order-safe `onReady` command queue on `window.BRX_Common`: `(window.BRX_Common = window.BRX_Common || {}).onReady ||= []; window.BRX_Common.onReady.push((panels) => { ... })`. The callback runs with the live `panels` API whether pushed before the registry loads (a pre-seeded queue doesn't block install; queued callbacks drain when ready) or after (routed through the same ready-gate). Folds the previous event+sync-check pair into one idiom — the preferred pattern for new consumers going forward. The `brx-common:ready` event stays for back-compat.

---

## [0.17.0] - 2026-06-25

### Added
- Granular lifecycle events: `panels.on('add', cb)` (new `PanelInfo`) and `panels.on('remove', cb)` (`{ id }`), alongside the existing coarse `on('change', cb)` full-snapshot event.
- `brx-common:ready` — a `window` DOM event (`detail: { version }`) dispatched once on install, since a consumer can't subscribe to `panels.on()` before the registry exists yet. Load-order-safe pattern: `if (window.BRX_Common?.panels) init(); else window.addEventListener(BRX_COMMON_READY_EVENT, init, { once: true });` (`BRX_COMMON_READY_EVENT` exported from the types).

---

## [0.16.0] - 2026-06-24

### Added
- Four-way docking: docks can now also be enabled on the **left** and **right** edges (previously top/bottom only), flanking the iframe as vertical side docks (single column, vertical resize) via a 3×3 CSS grid host (was a flex column).
- `panels.setHidden(idOrEl, hidden)` / `isHidden(idOrEl)` — display-only show/hide, independent of collapse state, and persisted across reloads.
- `panels.setEnabledPositions(positions)` — lets the host gate which edges exist at all, relocating any panels docked to a disabled edge.
- Per-panel `allowedPositions` on `register`/`create` — a panel can constrain which edges it accepts (intersected with the host's enabled positions).
- `list()` now also returns `hidden` and `title` per panel.

---

## [0.14.0] - 2026-06-24

### Added
- Empty docks now keep their accent chrome bar visible (as a drag target) as long as any panel exists elsewhere in the layout — previously an empty dock's bar disappeared entirely, making it impossible to drag a panel back into it.

### Changed
- Dock chrome bar thickened from 8px to 10px for an easier drag/click target.

### Fixed
- Bricks' preview width-reset regression: as a flex item, the iframe wrapper was shrink-wrapping to the iframe's ~320px min-content size on a responsive-width reset. Fixed with `align-self:stretch` (full width when width is `auto`) + `margin-inline:auto` (so an explicit responsive width still centers correctly).

---

## [0.13.0] - 2026-06-23

Version-sync only — no functional change (a package.json version correction to match the already-published tag).

---

## [0.12.0] - 2026-06-23

### Added
- Whole-header drag: the entire panel header is now the drag handle (the small grip icon is just a visual cue, not the only draggable area). A drag only begins past a 4px movement threshold, so a plain click on the header (or one of its interactive controls) still registers as a click, not an accidental drag.
- Panel body scrollbars now match the Bricks builder UI look (thin, accent-colored thumb on a `bg-3` track, 8px) via the `--builder-*` CSS variables, instead of the browser's default scrollbar styling.
- README gained a copy-paste console snippet so integrating developers can drop in demo panels and try drag/resize/close immediately without writing any code.

---

## [0.11.0] - 2026-06-23

### Changed
- `onCollapseChange` moved from a single slot on the dock to being stored per-panel on the registry entry. Every panel sharing a dock is now notified on collapse/expand (not just one), and the callback correctly travels with a panel across a cross-dock drag-and-drop move.

---

## [0.10.0] - 2026-06-23

### Added
- Comprehensive public-facing README (why/how, install, full API reference, persistence model, theming, CSS class reference, multi-plugin cooperation model, known limitations) and a GPL-2.0 `LICENSE`, in preparation for the package's own public repo.

---

## [0.1.0] - 2026-06-23

### Added
- Initial release: a standalone, dependency-free dock/registry engine (`window.BRX_Common.panels`) replacing the old bespoke "shrink the iframe's inline height" approach that collided with Bricks' own inline-height writes and with other plugins doing the same thing.
- Flex-column layout via one injected `!important` stylesheet (beats Bricks' inline wrapper height with no observer arms-race). Top/bottom dock containers, container-owned drag-resize, panels fill their dock, layout persisted to `localStorage` keyed by panel id, idempotent bootstrap (safe if multiple plugins load the same script).
