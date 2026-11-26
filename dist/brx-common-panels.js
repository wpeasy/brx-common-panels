/* brx-common-panels v0.35.0 — https://github.com/wpeasy/brx-common-panels (GPL-2.0-or-later) */
"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };

  // packages/brx-common-panels/src/index.ts
  var BRX_COMMON_READY_EVENT = "brx-common:ready";
  (function bootstrap() {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    if (window.BRX_Common && window.BRX_Common.panels) return;
    const VERSION = true ? "0.35.0" : "0.0.0-dev";
    const PREVIEW_ID = "bricks-preview";
    const WRAPPER_ID = "bricks-builder-iframe-wrapper";
    const HOST_CLASS = "brx-common-host";
    const DOCK_CLASS = "brx-common-dock";
    const BAR_CLASS = "brx-common-dock__bar";
    const CHEVRON_CLASS = "brx-common-dock__chevron";
    const ROWS_CLASS = "brx-common-dock__rows";
    const ROW_CLASS = "brx-common-dock__row";
    const DIVIDER_CLASS = "brx-common-dock__divider";
    const PANEL_CLASS = "brx-common-panel";
    const PANEL_HEADER_CLASS = "brx-common-panel__header";
    const PANEL_TITLE_CLASS = "brx-common-panel__title";
    const PANEL_TAG_CLASS = "brx-common-panel__tag";
    const COLLAPSED_CLICK_SLOP = 3;
    const PANEL_TOGGLE_CLASS = "brx-common-panel__toggle";
    const PANEL_SELF_COLLAPSED_CLASS = "brx-common-panel--collapsed";
    const PANEL_CLOSE_CLASS = "brx-common-panel__close";
    const PANEL_BODY_CLASS = "brx-common-panel__body";
    const PANEL_FOOTER_CLASS = "brx-common-panel__footer";
    const GHOST_CLASS = "brx-common-panel__ghost";
    const PLACEHOLDER_CLASS = "brx-common-dock__placeholder";
    const DRAGGING_CLASS = "brx-common-panel--dragging";
    const DOCK_DRAG_CLASS = "brx-common-dock--drag";
    const DRAG_ACTIVE_CLASS = "brx-common-drag-active";
    const RESIZE_ACTIVE_CLASS = "brx-common-resize-active";
    const STYLE_ID = "brx-common-panels-style";
    function siteScopeSuffix() {
      try {
        const hostScope = window.BRX_COMMON_PANELS_SCOPE;
        if (typeof hostScope === "string" && hostScope) {
          return "_" + hostScope.replace(/[^A-Za-z0-9_-]/g, "");
        }
        const path = location.pathname;
        const idx = path.indexOf("/wp-admin");
        const base = location.origin + (idx >= 0 ? path.slice(0, idx) : path);
        let hash = 0;
        for (let i = 0; i < base.length; i++) {
          hash = hash * 31 + base.charCodeAt(i) | 0;
        }
        return "_" + (hash >>> 0).toString(36);
      } catch (e) {
        return "";
      }
    }
    const LS_KEY = "brx-common-panels" + siteScopeSuffix();
    const LEGACY_LS_KEY = "brx-common-panels";
    function legacyLocationKey() {
      try {
        const path = location.pathname;
        const idx = path.indexOf("/wp-admin");
        const base = location.origin + (idx >= 0 ? path.slice(0, idx) : path);
        let hash = 0;
        for (let i = 0; i < base.length; i++) {
          hash = hash * 31 + base.charCodeAt(i) | 0;
        }
        return "brx-common-panels_" + (hash >>> 0).toString(36);
      } catch (e) {
        return LEGACY_LS_KEY;
      }
    }
    const SCALED_ATTR = "data-brx-scaled";
    const DEFAULT_HEIGHT = 300;
    const DEFAULT_MIN = 80;
    const MAX_PER_ROW = 5;
    const PANEL_MIN_WIDTH = 80;
    const PANEL_MIN_HEIGHT = 60;
    const PANEL_COLLAPSED_EXTENT = 30;
    const ALL_POSITIONS = ["top", "bottom", "left", "right"];
    const SIDE = (p) => p === "left" || p === "right";
    let accordionMode = false;
    let dockAutoCollapse = false;
    const registry = /* @__PURE__ */ new Map();
    const docks = /* @__PURE__ */ new Map();
    const listeners = /* @__PURE__ */ new Set();
    const addListeners = /* @__PURE__ */ new Set();
    const removeListeners = /* @__PURE__ */ new Set();
    let seq = 0;
    let enabledPositions = ALL_POSITIONS.slice();
    function permittedPositions(allowed) {
      const base = allowed && allowed.length ? allowed : ALL_POSITIONS;
      return base.filter((p) => enabledPositions.includes(p));
    }
    function resolvePosition(want, allowed) {
      var _a;
      const ok = permittedPositions(allowed);
      return ok.includes(want) ? want : (_a = ok[0]) != null ? _a : want;
    }
    function getWrapper() {
      return document.getElementById(WRAPPER_ID);
    }
    function getPreview() {
      const w = getWrapper();
      return (w == null ? void 0 : w.parentElement) || document.getElementById(PREVIEW_ID);
    }
    function ensureHost() {
      const preview = getPreview();
      if (preview) preview.classList.add(HOST_CLASS);
    }
    function getBricksGlobalProps() {
      var _a, _b, _c;
      const brxBody = document.querySelector(".brx-body");
      return (_c = (_b = (_a = brxBody == null ? void 0 : brxBody.__vue_app__) == null ? void 0 : _a.config) == null ? void 0 : _b.globalProperties) != null ? _c : null;
    }
    function getBricksState() {
      var _a;
      const props = getBricksGlobalProps();
      return (_a = props == null ? void 0 : props.$_state) != null ? _a : null;
    }
    function dockExtent(position) {
      const d = docks.get(position);
      if (!d) return 0;
      return SIDE(position) ? d.el.offsetWidth : d.el.offsetHeight;
    }
    function isBricksScaling(state) {
      if (!state.previewScaleActive) return false;
      const wrapperWidth = Number(state.previewWrapperWidth) || 0;
      if (wrapperWidth <= 0) return false;
      const previewWidth = Number(state.previewWidth) || 0;
      const scaleMaxRaw = Number(state.previewScaleMax);
      const scaleMax = Number.isFinite(scaleMaxRaw) ? scaleMaxRaw : 1;
      const h = Math.min(wrapperWidth / previewWidth, scaleMax);
      return h !== 1;
    }
    function correctBricksPreviewMeasurements() {
      var _a;
      if ((_a = document.getElementById(PREVIEW_ID)) == null ? void 0 : _a.classList.contains("canvas-preview-active")) return;
      const preview = getPreview();
      const wrapper = getWrapper();
      const state = getBricksState();
      if (!preview || !wrapper || !state) return;
      const width = Math.max(0, preview.offsetWidth - dockExtent("left") - dockExtent("right"));
      const height = Math.max(0, preview.offsetHeight - dockExtent("top") - dockExtent("bottom"));
      if (width > 0 && state.previewWrapperWidth !== width) state.previewWrapperWidth = width;
      if (height > 0 && state.previewWrapperHeight !== height) state.previewWrapperHeight = height;
      if (isBricksScaling(state)) wrapper.setAttribute(SCALED_ATTR, "true");
      else wrapper.removeAttribute(SCALED_ATTR);
    }
    let correctionRaf = null;
    function scheduleBricksPreviewCorrection() {
      if (typeof requestAnimationFrame === "undefined") {
        correctBricksPreviewMeasurements();
        return;
      }
      if (correctionRaf != null) return;
      correctionRaf = requestAnimationFrame(() => {
        correctionRaf = null;
        correctBricksPreviewMeasurements();
      });
    }
    let previewResizeObserver = null;
    function ensurePreviewResizeObserver() {
      if (previewResizeObserver || typeof ResizeObserver === "undefined") return;
      const preview = getPreview();
      if (!preview) return;
      previewResizeObserver = new ResizeObserver(() => {
        setTimeout(correctBricksPreviewMeasurements, 0);
        setTimeout(correctBricksPreviewMeasurements, 50);
      });
      previewResizeObserver.observe(preview);
    }
    function ensureStylesheet() {
      ensureHost();
      if (document.getElementById(STYLE_ID)) return;
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = [
        // Layout host: a 3x3 grid. Top/bottom docks span the full width (rows 1/3);
        // left/right docks flank the center (column 1/3 of row 2); the iframe wrapper
        // sits in the center cell. Empty side columns collapse to 0 width, so a
        // top/bottom-only layout behaves exactly like the previous flex column.
        //
        // :not(.canvas-preview-active) — Bricks' own Style Manager "Preview" toggle
        // adds this class to #bricks-preview and teleports #bricks-builder-iframe-
        // wrapper via an inline (non-important) fixed-position/height/scale style
        // into the Style Manager popup's preview column. Our grid + height:auto
        // !important rules would otherwise stomp that inline height unconditionally,
        // collapsing the Style Manager preview to near-zero height. Excluding this
        // state means we simply don't touch layout while Bricks owns it there; normal
        // main-canvas docking is unaffected since that class is absent outside the
        // Style Manager popup.
        "#" + PREVIEW_ID + ":not(.canvas-preview-active),." + HOST_CLASS + ":not(.canvas-preview-active){display:grid !important;grid-template-columns:auto minmax(0,1fr) auto;grid-template-rows:auto minmax(0,1fr) auto;}",
        // Grid placement + min-size reset apply ALWAYS (purely positional —
        // harmless whether or not Bricks is scaling).
        "#" + PREVIEW_ID + ":not(.canvas-preview-active) #" + WRAPPER_ID + ",." + HOST_CLASS + ":not(.canvas-preview-active) #" + WRAPPER_ID + "{grid-column:2;grid-row:2;min-height:0 !important;min-width:0 !important;}",
        // width/margin are deliberately NON-important: Bricks sets the responsive
        // canvas width as an INLINE style (e.g. 768px), which overrides width:100%;
        // on RESET (inline width removed) width:100% fills the center cell again.
        // margin-inline:auto centers an explicit responsive width. height:auto
        // !important beats Bricks' inline height; the grid cell stretch fills it.
        // max-width:100% !important caps the wrapper to the centre cell so an
        // inline responsive width (or Bricks' full-canvas inline width) can't spill
        // it over the left/right docks. width:100% (non-important) fills the cell on
        // reset; margin-inline:auto centres an explicit (smaller) responsive width.
        //
        // :not([data-brx-scaled]) — ONLY while Bricks ISN'T actively running its own
        // transform:scale(h) compensation. Bricks computes width/height/transform/
        // marginLeft as ONE self-consistent set sized to fit $_state.previewWrapperWidth/
        // Height; correctBricksPreviewMeasurements() feeds it the TRUE (dock-aware) cell
        // size, so when it IS scaling, its own output already fits the cell with no gap —
        // forcing height:auto/width/max-width on top of that would re-clip a box Bricks
        // already sized correctly and double-apply the shrink under its transform. So we
        // step fully out of the way here and let Bricks own the box while it's scaling.
        "#" + PREVIEW_ID + ":not(.canvas-preview-active) #" + WRAPPER_ID + ":not([" + SCALED_ATTR + '="true"]),.' + HOST_CLASS + ":not(.canvas-preview-active) #" + WRAPPER_ID + ":not([" + SCALED_ATTR + '="true"]){height:auto !important;max-width:100% !important;width:100%;margin-inline:auto;}',
        // Dock placement by edge.
        "." + DOCK_CLASS + '[data-position="top"]{grid-column:1 / -1;grid-row:1;}',
        "." + DOCK_CLASS + '[data-position="bottom"]{grid-column:1 / -1;grid-row:3;}',
        "." + DOCK_CLASS + '[data-position="left"]{grid-column:1;grid-row:2;}',
        "." + DOCK_CLASS + '[data-position="right"]{grid-column:3;grid-row:2;}',
        // Dock container — top/bottom stack bar+rows vertically (default).
        // The dock carries the same surface as the panels it holds. Without it,
        // collapsing every panel leaves the freed space showing whatever is
        // BEHIND the dock — the panels shrink to 30px strips but the dock keeps
        // its extent, so the remainder of the row was a bare rectangle of the
        // page underneath.
        "." + DOCK_CLASS + "{position:relative;display:flex;flex-direction:column;min-height:0;min-width:0;box-sizing:border-box;background:var(--builder-bg,#1e1e1e);}",
        "." + DOCK_CLASS + '[data-collapsed="true"]{height:auto !important;}',
        "." + DOCK_CLASS + ":empty{display:none;}",
        // ── Side docks (left/right): a vertical strip — flex ROW so the chrome bar
        //    sits on the inner (iframe-facing) edge and a single column of panels
        //    fills the height. The rows container width = the dock's resizable width. ──
        "." + DOCK_CLASS + '[data-position="left"],.' + DOCK_CLASS + '[data-position="right"]{flex-direction:row;height:100%;min-width:0;}',
        "." + DOCK_CLASS + '[data-position="left"]>.' + ROWS_CLASS + ",." + DOCK_CLASS + '[data-position="right"]>.' + ROWS_CLASS + "{flex:1 1 auto;height:100%;min-height:0;}",
        "." + DOCK_CLASS + '[data-position="left"]>.' + BAR_CLASS + ",." + DOCK_CLASS + '[data-position="right"]>.' + BAR_CLASS + "{height:auto;width:10px;cursor:ew-resize;}",
        // Single-column panels in a side dock: stack vertically, resize vertically.
        "." + DOCK_CLASS + '[data-position="left"] [data-brx-panel],.' + DOCK_CLASS + '[data-position="right"] [data-brx-panel]{flex:1 1 0;min-height:' + PANEL_MIN_HEIGHT + "px;min-width:0;overflow:hidden;}",
        // Horizontal divider variant (between vertically-stacked side-dock panels).
        "." + DIVIDER_CLASS + "--h{flex:0 0 4px !important;width:auto !important;height:4px !important;cursor:ns-resize !important;}",
        // Side-dock drop placeholder is a horizontal strip (min-height, not -width).
        "." + DOCK_CLASS + '[data-position="left"] .' + PLACEHOLDER_CLASS + ",." + DOCK_CLASS + '[data-position="right"] .' + PLACEHOLDER_CLASS + "{min-width:0;min-height:" + PANEL_MIN_HEIGHT + "px;}",
        // Rows container: vertical stack — each row holds up to MAX_PER_ROW
        // panels side by side; a 4th panel wraps to a new row beneath. The dock
        // height is content-driven (it grows taller as rows are added).
        "." + ROWS_CLASS + "{flex:0 0 auto;min-width:0;display:flex;flex-direction:column;}",
        "." + ROW_CLASS + "{flex:0 0 auto;min-height:0;min-width:0;display:flex;flex-direction:row;flex-wrap:nowrap;}",
        "." + ROW_CLASS + "+." + ROW_CLASS + "{border-top:1px solid var(--builder-border,#3a3a3a);}",
        "." + ROW_CLASS + ">[data-brx-panel]{flex:1 1 0;min-width:" + PANEL_MIN_WIDTH + "px;min-height:0;overflow:hidden;}",
        // Collapsed → hide the rows, leaving just the chrome bar.
        "." + DOCK_CLASS + '[data-collapsed="true"]>.' + ROWS_CLASS + "{display:none;}",
        // While dragging, every dock shows a drop area; an empty dock's rows get
        // a dashed drop-zone hint so a panel can be dropped into it.
        "." + DOCK_CLASS + "." + DOCK_DRAG_CLASS + " ." + ROWS_CLASS + "{min-height:46px;}",
        "." + DOCK_CLASS + "." + DOCK_DRAG_CLASS + " ." + ROWS_CLASS + ":empty{margin:4px;border:2px dashed var(--builder-color-accent,#3b82f6);background:rgba(59,130,246,.07);border-radius:3px;}",
        // Side docks need a WIDTH drop zone while dragging (an empty one is 0‑wide).
        // min-width overrides the inline width:0 of an empty dock without resizing a
        // populated one (whose extent width is already > 46).
        "." + DOCK_CLASS + '[data-position="left"].' + DOCK_DRAG_CLASS + ">." + ROWS_CLASS + ",." + DOCK_CLASS + '[data-position="right"].' + DOCK_DRAG_CLASS + ">." + ROWS_CLASS + "{min-width:46px;}",
        // Vertical divider between adjacent panels — drag to resize horizontally.
        "." + DIVIDER_CLASS + "{flex:0 0 4px;align-self:stretch;cursor:ew-resize;background:var(--builder-border,#3a3a3a);touch-action:none;}",
        // A divider resizes the PAIR either side of it. If either is a
        // collapsed strip -- a fixed basis -- there is nothing to drag, so
        // the handle goes rather than sitting there inert. See
        // syncDividerAffordance().
        "." + DIVIDER_CLASS + '[data-brx-fixed="true"]{display:none;}',
        // The hover colour of a panel handle is its OWN variable, so a host can keep it apart from the colour of the viewport handle
        // (both used the builder accent and read as the same control).
        "." + DIVIDER_CLASS + ":hover{background:var(--brx-common-handle-hover,var(--builder-color-accent,#3b82f6));}",
        // Chrome bar on the iframe-facing edge: the WHOLE bar toggles collapse
        // (click) and resizes (drag); a centered light chevron indicates state.
        "." + BAR_CLASS + "{flex:0 0 auto;display:flex;align-items:center;justify-content:center;height:10px;background:#3b3b3b;cursor:ns-resize;touch-action:none;user-select:none;transition:background .1s ease;}",
        // Locked: the bar still toggles the dock, but advertises no resize.
        "." + BAR_CLASS + '[data-brx-fixed="true"]{cursor:pointer;}',
        "." + BAR_CLASS + ":hover{background:var(--brx-common-handle-hover,var(--builder-color-accent,#3b82f6));}",
        "." + DOCK_CLASS + '[data-collapsed="true"]>.' + BAR_CLASS + "{cursor:pointer;}",
        "." + CHEVRON_CLASS + "{pointer-events:none;color:#cfcfcf;font:600 8px/1 system-ui,sans-serif;opacity:.85;}",
        "." + BAR_CLASS + ":hover ." + CHEVRON_CLASS + "{opacity:1;color:var(--brx-common-handle-hover-text,#cfcfcf);}",
        // Handle tooltip: in <body>, above Bricks' own toolbar (10004) and every dock.
        ".brx-common-tip{position:fixed;left:0;top:0;z-index:10006;pointer-events:none;padding:4px 8px;border-radius:4px;font:500 12px/1.3 system-ui,sans-serif;white-space:nowrap;background:var(--brx-common-tip-bg,#14171a);color:var(--brx-common-tip-fg,#f1f3f5);box-shadow:0 2px 8px rgba(0,0,0,.35);opacity:0;transition:opacity .12s ease;}",
        '.brx-common-tip[data-show="true"]{opacity:1;}',
        // ── Panel template (create()) — consistent header+body, Bricks builder colours, tight padding ──
        "." + PANEL_CLASS + "{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--builder-bg,#1e1e1e);color:var(--builder-color,#e0e0e0);font-family:inherit;font-size:12px;box-sizing:border-box;}",
        "." + PANEL_CLASS + " *{box-sizing:border-box;}",
        // Header/footer use --builder-bg-2/--builder-color (Bricks' own light/dark-
        // mode-reactive tokens, redefined under [data-builder-mode=light]) rather than
        // the fixed --bricks-bg-dark brand token, so the strip follows Bricks Builder's
        // own light/dark toggle instead of staying permanently dark.
        "." + PANEL_HEADER_CLASS + ",." + PANEL_FOOTER_CLASS + "{flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:3px 8px;min-height:24px;background:var(--builder-bg-2,#18191d);color:var(--builder-color,#e6e9ee);}",
        // The whole header is a drag handle → grab cursor (interactive children keep theirs).
        "." + PANEL_HEADER_CLASS + "{border-bottom:1px solid var(--builder-border,#2f3136);cursor:grab;}",
        "." + PANEL_HEADER_CLASS + " button,." + PANEL_HEADER_CLASS + " a,." + PANEL_HEADER_CLASS + " input,." + PANEL_HEADER_CLASS + " select,." + PANEL_HEADER_CLASS + " textarea{cursor:auto;}",
        "." + PANEL_FOOTER_CLASS + "{border-top:1px solid var(--builder-border,#2f3136);}",
        "." + PANEL_TITLE_CLASS + "{font-weight:600;white-space:nowrap;}",
        // Collapsed name tag. Hidden while the panel is open (the toggle's
        // tooltip carries the name there) and revealed along the collapsed
        // strip. Absolutely positioned rather than laid out in the flex
        // column: the strip is only 30px on its short axis, so competing
        // with the header for flex space leaves the tag a few pixels tall.
        // Offset by 34px to clear the toggle button in either orientation.
        "." + PANEL_TAG_CLASS + "{display:none;}",
        "." + PANEL_SELF_COLLAPSED_CLASS + ">." + PANEL_TAG_CLASS + "{display:flex;align-items:center;position:absolute;overflow:hidden;font:600 11px/1 system-ui,sans-serif;letter-spacing:.02em;color:var(--builder-color,#e6e9ee);opacity:.75;white-space:nowrap;pointer-events:none;user-select:none;}",
        // Top/bottom dock: the strip is a narrow COLUMN, so the name runs
        // down it. writing-mode rather than a rotate() transform, so the
        // box sizes to the rotated text instead of overflowing its own.
        "." + PANEL_SELF_COLLAPSED_CLASS + ">." + PANEL_TAG_CLASS + '[data-brx-axis="vertical"]{writing-mode:vertical-rl;text-orientation:mixed;top:34px;bottom:4px;left:0;right:0;justify-content:flex-start;}',
        // Side dock: the strip is a short full-width ROW, so it reads flat.
        "." + PANEL_SELF_COLLAPSED_CLASS + ">." + PANEL_TAG_CLASS + '[data-brx-axis="horizontal"]{left:34px;right:4px;top:0;bottom:0;line-height:' + PANEL_COLLAPSED_EXTENT + "px;}",
        // Per-panel expand/collapse button, far left of the header — the slot
        // the old drag grip occupied. The grip is gone: the whole header has
        // always been the drag handle, so it was decoration competing for the
        // most reachable corner of the panel.
        // A resting background so the arrow reads as a control rather than
        // punctuation in the header, and Bricks' own accent on hover. The
        // accent token is right HERE (unlike our plugin's own buttons, which
        // follow the Settings theme): this is dock chrome for the builder, and
        // the package ships standalone with no knowledge of any consumer's
        // theme — so it matches Bricks, with a literal fallback for a document
        // where the builder's variables are not defined.
        // align-self:flex-start, not the header's own centring: a consumer whose
        // header wraps to two rows (the CSS Panel's does below 1100px) would
        // otherwise centre this button against the FULL two-row height, lining it
        // up with neither row and pushing it outside a collapsed panel's visible
        // strip. Same misalignment that afflicted the old drag grip.
        "." + PANEL_TOGGLE_CLASS + "{flex:0 0 auto;align-self:flex-start;display:flex;align-items:center;justify-content:center;width:16px;height:16px;padding:0;border:0;border-radius:3px;background:var(--builder-bg-3,rgba(255,255,255,.10));color:inherit;opacity:.85;font:600 15px/1 system-ui,sans-serif;cursor:pointer;user-select:none;transition:color .12s ease-out,background-color .12s ease-out,opacity .12s ease-out;}",
        "." + PANEL_TOGGLE_CLASS + ":hover{opacity:1;color:var(--builder-color-accent,#ffd43b);background:var(--builder-bg-3,rgba(255,255,255,.18));}",
        "." + PANEL_TOGGLE_CLASS + ":focus-visible{outline:1px solid var(--builder-color-accent,#ffd43b);outline-offset:1px;}",
        // A bespoke panel with no header of its own still gets a toggle; it is
        // pinned to the panel's top-left instead of sitting in a header row.
        "." + PANEL_TOGGLE_CLASS + "--floating{position:absolute;top:4px;left:4px;z-index:2;background:var(--builder-bg-2,#18191d);}",
        // ── Per-panel collapse ────────────────────────────────────────────
        // The panel keeps only its header strip. Body and footer go, and the
        // root gets `position:relative` so a floating toggle has something to
        // anchor to.
        "[data-brx-panel]{position:relative;}",
        "." + PANEL_SELF_COLLAPSED_CLASS + ">." + PANEL_BODY_CLASS + ",." + PANEL_SELF_COLLAPSED_CLASS + ">." + PANEL_FOOTER_CLASS + "{display:none !important;}",
        // Collapsed in a top/bottom dock the panel is a NARROW VERTICAL strip,
        // so everything in the header except the toggle would overflow it —
        // the title, the close button, any bespoke controls. Side docks
        // collapse to a full-width strip instead, where the header still fits,
        // so their contents deliberately stay visible.
        "." + DOCK_CLASS + '[data-position="top"] .' + PANEL_SELF_COLLAPSED_CLASS + ">." + PANEL_HEADER_CLASS + ">*:not(." + PANEL_TOGGLE_CLASS + "),." + DOCK_CLASS + '[data-position="bottom"] .' + PANEL_SELF_COLLAPSED_CLASS + ">." + PANEL_HEADER_CLASS + ">*:not(." + PANEL_TOGGLE_CLASS + "){display:none !important;}",
        "." + DOCK_CLASS + '[data-position="top"] .' + PANEL_SELF_COLLAPSED_CLASS + ">." + PANEL_HEADER_CLASS + ",." + DOCK_CLASS + '[data-position="bottom"] .' + PANEL_SELF_COLLAPSED_CLASS + ">." + PANEL_HEADER_CLASS + "{padding-inline:2px;justify-content:center;}",
        // A collapsed panel must be allowed BELOW the resize clamps, which are
        // there to stop a drag shrinking a panel into uselessness — a
        // deliberate collapse is not that.
        "." + PANEL_SELF_COLLAPSED_CLASS + "{min-width:0 !important;min-height:0 !important;}",
        /*
         * A collapsed panel is a clickable strip, so it is tinted to read as
         * one -- a MUTED wash of Bricks' own accent at rest, the full accent
         * on hover.
         *
         * color-mix against the panel background rather than `transparent`:
         * mixing to transparent leaves the strip translucent, so whatever
         * sits behind the dock bleeds through and the tint changes with it.
         *
         * The hover TEXT colour is --builder-color-accent-inverse, not a
         * hardcoded dark. Bricks' accent is yellow, where the usual
         * light-on-accent answer is unreadable; Bricks already solved that
         * pairing and this reuses its answer, so a re-themed builder stays
         * legible. The tag inherits, so the rotated name flips with it.
         */
        /*
         * Border + margin replace the divider that used to separate these.
         * With the dividers hidden beside a collapsed panel (0.28.0) the
         * strips met flush and read as one block, so a neighbour was only
         * findable by its label.
         *
         * margin is axis-agnostic on purpose -- 1px on every side gives 2px
         * between two adjacent strips whichever way the dock lays them out,
         * so it needs no top/bottom-vs-side branch. The border is absorbed
         * by the fixed strip extent rather than widening it, because panels
         * are already box-sizing:border-box.
         */
        "." + PANEL_SELF_COLLAPSED_CLASS + "{background:color-mix(in srgb,var(--builder-color-accent,#ffd64f) 12%,var(--builder-bg-2,#22262b)) !important;border:1px solid var(--builder-border,#3a3a3a);margin:1px;cursor:grab;transition:background .12s ease,color .12s ease,border-color .12s ease;}",
        "." + PANEL_SELF_COLLAPSED_CLASS + ":hover{border-color:var(--builder-color-accent,#ffd64f);}",
        "." + PANEL_SELF_COLLAPSED_CLASS + ":hover{background:var(--builder-color-accent,#ffd64f) !important;color:var(--builder-color-accent-inverse,#1a1c20) !important;}",
        "." + PANEL_SELF_COLLAPSED_CLASS + ":hover>." + PANEL_TAG_CLASS + "{color:inherit;opacity:1;}",
        "." + PANEL_SELF_COLLAPSED_CLASS + ":hover ." + PANEL_HEADER_CLASS + "{background:transparent;color:inherit;}",
        /*
         * NO transition on the panel extent -- collapse and expand are
         * INSTANT.
         *
         * There was a flex-basis ease-out here, and the machinery to make it
         * run was substantial: measure the current extent, apply the
         * destination to measure the target, snap back, force a reflow, then
         * transition between the two numbers, then hand the panel back to the
         * flex algorithm on transitionend with a timeout fallback for the
         * case where the transition never starts. Every step of that existed
         * to work around flex-grow being un-animatable when the item is the
         * only one growing.
         *
         * It read as clunky rather than smooth -- a dock reflows its whole
         * row around the animating panel, so the movement was never just the
         * one element -- and none of the above is needed to arrive at the
         * same final layout. The colour tint on the collapsed strip keeps its
         * own short transition; that one is a hover affordance, not a layout
         * change.
         */
        // While dragging, the original panel is temporarily removed from flow
        // so BOTH docks reflow live (source redistributes/empties, target opens
        // a slot). A placeholder shows where it will land.
        "." + DRAGGING_CLASS + "{display:none !important;}",
        // While a panel drag is in progress, kill text selection everywhere (so the
        // pointer sweeping across the page — including the preview iframe — doesn't
        // paint a blue selection) and make the iframe ignore the pointer entirely
        // (drop targeting is coordinate-based, so this costs nothing).
        "." + DRAG_ACTIVE_CLASS + ",." + DRAG_ACTIVE_CLASS + " *{user-select:none !important;-webkit-user-select:none !important;}",
        "." + DRAG_ACTIVE_CLASS + " #" + WRAPPER_ID + "{pointer-events:none !important;}",
        "." + PLACEHOLDER_CLASS + "{flex:1 1 0;min-width:" + PANEL_MIN_WIDTH + "px;align-self:stretch;box-sizing:border-box;border:2px dashed var(--builder-color-accent,#3b82f6);background:rgba(59,130,246,.10);border-radius:2px;pointer-events:none;}",
        // Ghost that follows the cursor.
        "." + GHOST_CLASS + "{position:fixed;left:0;top:0;z-index:2147483646;pointer-events:none;white-space:nowrap;padding:4px 10px;border-radius:3px;font:600 12px/1 system-ui,sans-serif;background:var(--builder-bg-2,#18191d);color:var(--builder-color,#e6e9ee);border:1px solid var(--builder-color-accent,#3b82f6);box-shadow:0 6px 18px rgba(0,0,0,.45);opacity:.92;}",
        // Close (✕) button — pushed to the top-right of the header.
        "." + PANEL_CLOSE_CLASS + "{margin-left:auto;flex:0 0 auto;display:flex;align-items:center;justify-content:center;width:18px;height:18px;padding:0;border:0;background:transparent;color:inherit;cursor:pointer;font:600 12px/1 system-ui,sans-serif;opacity:.7;}",
        "." + PANEL_CLOSE_CLASS + ":hover{opacity:1;}",
        "." + PANEL_BODY_CLASS + "{flex:1 1 auto;min-height:0;overflow:auto;padding:6px 8px;}",
        "." + PANEL_BODY_CLASS + "--flush{padding:0;}",
        // Narrow scrollbars matching the Bricks builder UI (accent thumb on bg-3
        // track) — applied to the panel AND every descendant, so nested scroll
        // areas (grids, editors) get the same slim scrollbar.
        "." + PANEL_CLASS + ",." + PANEL_CLASS + " *{scrollbar-width:thin;scrollbar-color:var(--builder-color-accent,#3b82f6) var(--builder-bg-3,#2a2a2a);}",
        "." + PANEL_CLASS + " ::-webkit-scrollbar,." + PANEL_CLASS + "::-webkit-scrollbar{width:6px;height:6px;}",
        "." + PANEL_CLASS + " ::-webkit-scrollbar-track,." + PANEL_CLASS + "::-webkit-scrollbar-track{background-color:var(--builder-bg-3,#2a2a2a);}",
        "." + PANEL_CLASS + " ::-webkit-scrollbar-thumb,." + PANEL_CLASS + "::-webkit-scrollbar-thumb{background-color:var(--builder-color-accent,#3b82f6);border-radius:3px;}"
      ].join("");
      (document.head || document.documentElement).appendChild(style);
      ensurePreviewResizeObserver();
      correctBricksPreviewMeasurements();
    }
    function loadLayout() {
      var _a, _b;
      try {
        const raw = (_b = (_a = localStorage.getItem(LS_KEY)) != null ? _a : localStorage.getItem(legacyLocationKey())) != null ? _b : localStorage.getItem(LEGACY_LS_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return {
          panels: (parsed == null ? void 0 : parsed.panels) && typeof parsed.panels === "object" ? parsed.panels : {},
          docks: (parsed == null ? void 0 : parsed.docks) && typeof parsed.docks === "object" ? parsed.docks : {}
        };
      } catch (e) {
        return { panels: {}, docks: {} };
      }
    }
    function persistPanel(id, patch) {
      try {
        const m = loadLayout();
        m.panels[id] = __spreadValues(__spreadValues({}, m.panels[id] || { position: "bottom" }), patch);
        localStorage.setItem(LS_KEY, JSON.stringify(m));
      } catch (e) {
      }
    }
    function saveDockLayout(dock) {
      rowPanels(dock).forEach((el, i) => {
        const id = el.dataset.brxId;
        if (!id) return;
        const w = el.dataset.brxWidth ? parseFloat(el.dataset.brxWidth) : void 0;
        persistPanel(id, { position: dock.position, order: i, width: w });
      });
    }
    function persistDock(position, patch) {
      try {
        const m = loadLayout();
        m.docks[position] = __spreadValues(__spreadValues({}, m.docks[position] || {}), patch);
        localStorage.setItem(LS_KEY, JSON.stringify(m));
      } catch (e) {
      }
    }
    function chevronChar(position, collapsed) {
      if (position === "left") return collapsed ? "\u25B8" : "\u25C2";
      if (position === "right") return collapsed ? "\u25C2" : "\u25B8";
      if (position === "bottom") return collapsed ? "\u25B4" : "\u25BE";
      return collapsed ? "\u25BE" : "\u25B4";
    }
    function updateChevron(state) {
      if (state.chevron) state.chevron.textContent = chevronChar(state.position, state.collapsed);
    }
    function dockForEl(el) {
      let found;
      docks.forEach((d) => {
        if (d.el.contains(el)) found = d;
      });
      return found;
    }
    function panelsIn(rowEl) {
      return Array.prototype.filter.call(rowEl.children, (c) => c.hasAttribute("data-brx-panel"));
    }
    function rowPanels(dock) {
      return Array.prototype.slice.call(dock.rowsEl.querySelectorAll("[data-brx-panel]"));
    }
    function visibleRowPanels(dock) {
      return rowPanels(dock).filter((p) => p.style.display !== "none");
    }
    function orderedVisiblePanels(dock) {
      const persisted = loadLayout().panels;
      return visibleRowPanels(dock).sort((a, b) => {
        var _a, _b, _c, _d;
        const oa = (_b = (_a = persisted[a.dataset.brxId || ""]) == null ? void 0 : _a.order) != null ? _b : Number.MAX_SAFE_INTEGER;
        const ob = (_d = (_c = persisted[b.dataset.brxId || ""]) == null ? void 0 : _c.order) != null ? _d : Number.MAX_SAFE_INTEGER;
        return oa - ob;
      });
    }
    function applyRowHeights(dock) {
      if (SIDE(dock.position)) {
        dock.rowsEl.style.width = visibleRowPanels(dock).length ? dock.height + "px" : "0px";
        return;
      }
      Array.prototype.slice.call(dock.rowsEl.querySelectorAll("." + ROW_CLASS)).forEach((r) => {
        r.style.height = dock.height + "px";
      });
    }
    function isSelfCollapsed(el) {
      var _a;
      const id = el.dataset.brxId;
      return !!(id && ((_a = registry.get(id)) == null ? void 0 : _a.selfCollapsed));
    }
    function panelFlex(slot, equal) {
      if (isSelfCollapsed(slot)) return "0 0 " + PANEL_COLLAPSED_EXTENT + "px";
      return (equal ? "1" : slot.dataset.brxWidth || "1") + " 1 0";
    }
    function panelToggleChar(position, collapsed) {
      if (SIDE(position)) return collapsed ? "\u25BE" : "\u25B4";
      return collapsed ? "\u25B8" : "\u25C2";
    }
    const labels = {
      dragResizeClickCollapse: "Drag to resize, click to collapse",
      clickCollapse: "Click to collapse",
      clickExpand: "Click to expand",
      dragResizePanels: "Drag to resize panels"
    };
    function setLabels(next) {
      Object.keys(next).forEach((k) => {
        const v = next[k];
        if (typeof v === "string" && v !== "") labels[k] = v;
      });
    }
    function tipSideFor(position) {
      return position === "left" ? "right" : position === "right" ? "left" : position === "top" ? "bottom" : "top";
    }
    let tipEl = null;
    function tipNode() {
      if (tipEl && tipEl.isConnected) return tipEl;
      const t = document.createElement("div");
      t.className = "brx-common-tip";
      t.setAttribute("role", "tooltip");
      document.body.appendChild(t);
      tipEl = t;
      return t;
    }
    function attachTip(el, text, side) {
      const GAP = 8;
      const EDGE = 6;
      const sideOf = () => typeof side === "function" ? side() : side;
      const textOf = () => typeof text === "function" ? text() : text;
      let shown = false;
      const place = (e) => {
        const t = tipNode();
        const s = sideOf();
        const r = el.getBoundingClientRect();
        const tw = t.offsetWidth;
        const th = t.offsetHeight;
        const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
        let x;
        let y;
        if (s === "left" || s === "right") {
          const py = e ? e.clientY : r.top + r.height / 2;
          y = clamp(py - th / 2, EDGE, window.innerHeight - th - EDGE);
          x = s === "right" ? r.right + GAP : r.left - GAP - tw;
        } else {
          const px = e ? e.clientX : r.left + r.width / 2;
          x = clamp(px - tw / 2, EDGE, window.innerWidth - tw - EDGE);
          y = s === "bottom" ? r.bottom + GAP : r.top - GAP - th;
        }
        t.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
      };
      const onEnter = (e) => {
        if (e.pointerType === "touch") return;
        const label = textOf();
        if (!label || !el.isConnected) return;
        const t = tipNode();
        t.textContent = label;
        shown = true;
        place(e);
        t.setAttribute("data-show", "true");
      };
      const onMove = (e) => {
        if (shown) place(e);
      };
      const hide = () => {
        shown = false;
        if (tipEl) tipEl.removeAttribute("data-show");
      };
      el.addEventListener("pointerenter", onEnter);
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerleave", hide);
      el.addEventListener("pointerdown", hide);
      return () => {
        hide();
        el.removeEventListener("pointerenter", onEnter);
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerleave", hide);
        el.removeEventListener("pointerdown", hide);
      };
    }
    let balloonStyled = null;
    function hasBalloonStyles() {
      if (balloonStyled !== null) return balloonStyled;
      balloonStyled = false;
      const sheets = document.styleSheets;
      for (let i = 0; i < sheets.length && !balloonStyled; i++) {
        let rules;
        try {
          rules = sheets[i].cssRules;
        } catch (e) {
          continue;
        }
        for (let j = 0; j < rules.length; j++) {
          const sel = rules[j].selectorText;
          if (sel && sel.indexOf("data-balloon") !== -1) {
            balloonStyled = true;
            break;
          }
        }
      }
      return balloonStyled;
    }
    function syncPanelToggle(entry, id) {
      const btn = entry.toggleEl;
      if (!btn) return;
      const collapsed = !!entry.selfCollapsed;
      btn.textContent = panelToggleChar(entry.position, collapsed);
      const name = entry.title || (id ? panelTitle(entry, id) : "");
      const action = collapsed ? "Expand" : "Collapse";
      const styled = hasBalloonStyles();
      if (name && !collapsed && styled) {
        btn.setAttribute("data-balloon", name);
        btn.setAttribute("data-balloon-pos", "bottom-left");
        btn.removeAttribute("title");
      } else {
        btn.removeAttribute("data-balloon");
        btn.removeAttribute("data-balloon-pos");
        if (!styled && name && !collapsed) {
          btn.setAttribute("title", name);
        } else {
          btn.removeAttribute("title");
        }
      }
      btn.setAttribute("aria-label", name ? action + " " + name : action + " panel");
      btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
      if (entry.tagEl) {
        entry.tagEl.textContent = name;
        entry.tagEl.dataset.brxAxis = SIDE(entry.position) ? "horizontal" : "vertical";
      }
    }
    function layoutDockSlots(dock, slots, equal = false) {
      const hidden = rowPanels(dock).filter((p) => p.style.display === "none");
      dock.rowsEl.textContent = "";
      if (SIDE(dock.position)) {
        const hasPanels = slots.some((s) => s.hasAttribute("data-brx-panel"));
        dock.rowsEl.style.width = hasPanels ? dock.height + "px" : "0px";
        slots.forEach((slot, i) => {
          if (slot.hasAttribute("data-brx-panel")) {
            slot.style.flex = panelFlex(slot, equal);
          }
          if (i > 0) dock.rowsEl.appendChild(createDivider(true, dock.position));
          dock.rowsEl.appendChild(slot);
        });
        hidden.forEach((p) => dock.rowsEl.appendChild(p));
        return;
      }
      for (let i = 0; i < slots.length; i += MAX_PER_ROW) {
        const rowEl = document.createElement("div");
        rowEl.className = ROW_CLASS;
        rowEl.style.height = dock.height + "px";
        const group = slots.slice(i, i + MAX_PER_ROW);
        group.forEach((slot) => {
          if (slot.hasAttribute("data-brx-panel")) {
            slot.style.flex = panelFlex(slot, equal);
          }
          rowEl.appendChild(slot);
        });
        for (let j = 0; j < group.length - 1; j++) {
          rowEl.insertBefore(createDivider(false, dock.position), group[j + 1]);
        }
        dock.rowsEl.appendChild(rowEl);
      }
      hidden.forEach((p) => dock.rowsEl.appendChild(p));
    }
    function repackRows(dock) {
      layoutDockSlots(dock, orderedVisiblePanels(dock));
    }
    function createDivider(vertical = false, position = "bottom") {
      const divider = document.createElement("div");
      divider.className = DIVIDER_CLASS + (vertical ? " " + DIVIDER_CLASS + "--h" : "");
      attachTip(divider, () => labels.dragResizePanels, tipSideFor(position));
      const MIN = vertical ? PANEL_MIN_HEIGHT : PANEL_MIN_WIDTH;
      const sizeOf = (el) => vertical ? el.offsetHeight : el.offsetWidth;
      const coordOf = (e) => vertical ? e.clientY : e.clientX;
      let start = 0;
      let prev = null;
      let next = null;
      let startPrev = 0;
      let startNext = 0;
      const onMove = (e) => {
        if (!prev || !next) return;
        const delta = coordOf(e) - start;
        let a = startPrev + delta;
        let b = startNext - delta;
        if (a < MIN) {
          b -= MIN - a;
          a = MIN;
        }
        if (b < MIN) {
          a -= MIN - b;
          b = MIN;
        }
        prev.style.flex = a + " 1 0";
        next.style.flex = b + " 1 0";
      };
      const onUp = (e) => {
        var _a;
        (_a = divider.releasePointerCapture) == null ? void 0 : _a.call(divider, e.pointerId);
        document.documentElement.classList.remove(RESIZE_ACTIVE_CLASS);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        const container = divider.parentElement;
        const dock = container ? dockForEl(container) : void 0;
        if (container) panelsIn(container).forEach((p) => {
          if (isSelfCollapsed(p)) return;
          p.dataset.brxWidth = String(sizeOf(p));
        });
        if (dock) saveDockLayout(dock);
        emitChange();
      };
      divider.addEventListener("pointerdown", (e) => {
        var _a;
        if (e.button !== 0) return;
        document.documentElement.classList.add(RESIZE_ACTIVE_CLASS);
        prev = divider.previousElementSibling;
        next = divider.nextElementSibling;
        const container = divider.parentElement;
        if (!prev || !next || !container) return;
        e.preventDefault();
        const panels = panelsIn(container);
        const sizes = panels.map(sizeOf);
        panels.forEach((p, i) => {
          p.style.flex = sizes[i] + " 1 0";
        });
        startPrev = sizes[panels.indexOf(prev)];
        startNext = sizes[panels.indexOf(next)];
        start = coordOf(e);
        (_a = divider.setPointerCapture) == null ? void 0 : _a.call(divider, e.pointerId);
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });
      return divider;
    }
    function resolveDropTarget(x, y, dragged) {
      var _a, _b, _c, _d;
      const permitted = permittedPositions((_a = entryForEl(dragged)) == null ? void 0 : _a.allowed);
      const fallback = dragged.getAttribute("data-brx-panel") || permitted[0] || "bottom";
      if (!permitted.length) return { position: fallback, index: 0 };
      const overDock = (p) => {
        const d = docks.get(p);
        if (!d) return false;
        const r = d.el.getBoundingClientRect();
        return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      };
      let position = (_b = permitted.find(overDock)) != null ? _b : null;
      if (!position) {
        const wr = (_c = getWrapper()) == null ? void 0 : _c.getBoundingClientRect();
        if (wr) {
          const dist = {
            top: Math.abs(y - wr.top),
            bottom: Math.abs(y - wr.bottom),
            left: Math.abs(x - wr.left),
            right: Math.abs(x - wr.right)
          };
          position = (_d = permitted.slice().sort((a, b) => dist[a] - dist[b])[0]) != null ? _d : null;
        }
      }
      if (!position) return { position: fallback, index: 0 };
      const target = docks.get(position);
      if (!target) return { position, index: 0 };
      if (SIDE(position)) {
        const panels = panelsIn(target.rowsEl).filter((p) => p !== dragged);
        let idx = panels.length;
        for (let i = 0; i < panels.length; i++) {
          const pr = panels[i].getBoundingClientRect();
          if (y < pr.top + pr.height / 2) {
            idx = i;
            break;
          }
        }
        return { position, index: idx };
      }
      const rows = Array.prototype.slice.call(target.rowsEl.querySelectorAll("." + ROW_CLASS));
      let flatBefore = 0;
      for (let r = 0; r < rows.length; r++) {
        const panels = panelsIn(rows[r]).filter((p) => p !== dragged);
        const rect = rows[r].getBoundingClientRect();
        const inThisRow = y < rect.bottom || r === rows.length - 1;
        if (inThisRow) {
          let pos = panels.length;
          for (let i = 0; i < panels.length; i++) {
            const pr = panels[i].getBoundingClientRect();
            if (x < pr.left + pr.width / 2) {
              pos = i;
              break;
            }
          }
          return { position, index: flatBefore + pos };
        }
        flatBefore += panels.length;
      }
      return { position, index: flatBefore };
    }
    function movePanelTo(panel, position, index) {
      const fromPos = panel.getAttribute("data-brx-panel");
      const fromDock = fromPos ? docks.get(fromPos) : void 0;
      const toDock = docks.get(position) || ensureDock(position, {});
      const others = orderedVisiblePanels(toDock).filter((p) => p !== panel);
      toDock.rowsEl.appendChild(panel);
      panel.setAttribute("data-brx-panel", position);
      const id = panel.dataset.brxId;
      if (id) {
        const entry = registry.get(id);
        if (entry) {
          entry.position = position;
          syncPanelToggle(entry);
        }
      }
      const sameDock = !!fromDock && fromDock === toDock;
      const flat = others.slice();
      flat.splice(Math.max(0, Math.min(index, flat.length)), 0, panel);
      if (!sameDock) {
        flat.forEach((p) => {
          delete p.dataset.brxWidth;
        });
      }
      flat.forEach((p, i) => {
        if (p.dataset.brxId) persistPanel(p.dataset.brxId, { position, order: i });
      });
      layoutDockSlots(toDock, flat);
      saveDockLayout(toDock);
      if (fromDock && !sameDock) {
        rowPanels(fromDock).forEach((p) => {
          delete p.dataset.brxWidth;
        });
        repackRows(fromDock);
        saveDockLayout(fromDock);
        if (fromPos) cleanupDock(fromPos);
      }
      enforceAccordion(position);
      if (fromPos && fromPos !== position) enforceAccordion(fromPos);
      emitChange();
    }
    function reflowDragPreview(placeholder, dragged, target) {
      if (placeholder.parentElement) placeholder.remove();
      const origin = dragged.getAttribute("data-brx-panel");
      ALL_POSITIONS.forEach((pos) => {
        const d = docks.get(pos);
        if (!d) return;
        const slots = orderedVisiblePanels(d).filter((p) => p !== dragged);
        if (pos === target.position) {
          slots.splice(Math.max(0, Math.min(target.index, slots.length)), 0, placeholder);
        }
        const isGaining = pos === target.position && pos !== origin;
        const isLosing = pos === origin && pos !== target.position;
        layoutDockSlots(d, slots, isGaining || isLosing);
        d.el.style.display = "";
      });
    }
    function createPanelToggle() {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = PANEL_TOGGLE_CLASS;
      btn.setAttribute("data-brx-no-drag", "");
      btn.addEventListener("click", (e) => {
        var _a;
        e.preventDefault();
        e.stopPropagation();
        const panel = btn.closest("[data-brx-panel]");
        const id = panel == null ? void 0 : panel.dataset.brxId;
        if (id) setPanelCollapsed(id, !((_a = registry.get(id)) == null ? void 0 : _a.selfCollapsed));
      });
      return btn;
    }
    function attachPanelToggle(entry) {
      if (entry.toggleEl) return;
      const btn = createPanelToggle();
      const header = entry.el.querySelector("." + PANEL_HEADER_CLASS);
      if (header) {
        header.insertBefore(btn, header.firstChild);
      } else {
        btn.classList.add(PANEL_TOGGLE_CLASS + "--floating");
        entry.el.appendChild(btn);
      }
      entry.toggleEl = btn;
      const tag = document.createElement("div");
      tag.className = PANEL_TAG_CLASS;
      tag.setAttribute("aria-hidden", "true");
      entry.el.appendChild(tag);
      entry.tagEl = tag;
      syncPanelToggle(entry);
    }
    function applyPanelExtent(entry) {
      const el = entry.el;
      el.style.flex = entry.selfCollapsed ? "0 0 " + PANEL_COLLAPSED_EXTENT + "px" : panelFlex(el, false);
    }
    function setPanelCollapsed(idOrEl, collapsed, cascaded, standIn) {
      const id = typeof idOrEl === "string" ? idOrEl : idOrEl.dataset.brxId;
      const entry = id ? registry.get(id) : void 0;
      if (!entry || !id) return;
      if (!!entry.selfCollapsed === !!collapsed) return;
      if (accordionMode && !collapsed && !cascaded) {
        registry.forEach((other, otherId) => {
          if (otherId === id) return;
          if (other.position !== entry.position) return;
          if (other.selfCollapsed) return;
          if (other.el.style.display === "none") return;
          setPanelCollapsed(otherId, true, true);
        });
      }
      entry.selfCollapsed = !!collapsed;
      entry.el.classList.toggle(PANEL_SELF_COLLAPSED_CLASS, !!collapsed);
      syncPanelToggle(entry);
      entry.autoOpened = !!standIn && !collapsed;
      if (!entry.autoOpened) persistPanel(id, { selfCollapsed: !!collapsed });
      applyPanelExtent(entry);
      if (!cascaded) {
        syncDockAutoCollapse(entry);
        emitChange();
      }
    }
    function enforceAccordion(position) {
      if (!accordionMode) return;
      let changed = false;
      (position ? [position] : ALL_POSITIONS).forEach((pos) => {
        var _a, _b;
        const dock = docks.get(pos);
        if (!dock) return;
        const panels = orderedVisiblePanels(dock);
        if (panels.length < 1) return;
        const entryOf = (p) => {
          const id = p.dataset.brxId;
          return id ? registry.get(id) : void 0;
        };
        const isOpen = (p) => {
          const e = entryOf(p);
          return !!e && !e.selfCollapsed;
        };
        const keep = (_b = (_a = panels.find((p) => {
          var _a2;
          return isOpen(p) && !((_a2 = entryOf(p)) == null ? void 0 : _a2.autoOpened);
        })) != null ? _a : panels.find(isOpen)) != null ? _b : panels[0];
        panels.forEach((p) => {
          const id = p.dataset.brxId;
          const entry = id ? registry.get(id) : void 0;
          if (!id || !entry) return;
          const wantCollapsed = p !== keep;
          if (!!entry.selfCollapsed === wantCollapsed) return;
          setPanelCollapsed(id, wantCollapsed, true, !wantCollapsed);
          changed = true;
        });
        const keepEntry = entryOf(keep);
        if (keepEntry) syncDockAutoCollapse(keepEntry);
      });
      if (changed) emitChange();
    }
    function setAccordionMode(enabled) {
      const wasOff = !accordionMode;
      accordionMode = !!enabled;
      if (accordionMode && wasOff) enforceAccordion();
    }
    function isAccordionMode() {
      return accordionMode;
    }
    function syncDockAutoCollapse(entry) {
      if (!dockAutoCollapse) return;
      const dock = docks.get(entry.position);
      if (!dock) return;
      const panels = visibleRowPanels(dock);
      if (!panels.length) return;
      const allCollapsed = panels.every((p) => {
        var _a;
        const pid = p.dataset.brxId;
        return !!(pid && ((_a = registry.get(pid)) == null ? void 0 : _a.selfCollapsed));
      });
      setDockCollapsed(dock, allCollapsed);
    }
    function setDockAutoCollapse(enabled) {
      dockAutoCollapse = !!enabled;
    }
    function isDockAutoCollapse() {
      return dockAutoCollapse;
    }
    function isPanelCollapsed(idOrEl) {
      var _a;
      const id = typeof idOrEl === "string" ? idOrEl : idOrEl.dataset.brxId;
      return !!(id && ((_a = registry.get(id)) == null ? void 0 : _a.selfCollapsed));
    }
    function isInteractiveTarget(t) {
      var _a;
      const el = t;
      return !!((_a = el == null ? void 0 : el.closest) == null ? void 0 : _a.call(el, "button, a, input, select, textarea, label, [contenteditable], [data-brx-no-drag]"));
    }
    function wireCollapsedClickToExpand(panel) {
      panel.addEventListener("pointerdown", (e) => {
        var _a;
        if (e.button !== 0) return;
        const id = panel.dataset.brxId;
        if (!id || !((_a = registry.get(id)) == null ? void 0 : _a.selfCollapsed)) return;
        if (isInteractiveTarget(e.target)) return;
        const startX = e.clientX;
        const startY = e.clientY;
        const onUp = (ev) => {
          var _a2;
          window.removeEventListener("pointerup", onUp);
          if (Math.abs(ev.clientX - startX) >= COLLAPSED_CLICK_SLOP) return;
          if (Math.abs(ev.clientY - startY) >= COLLAPSED_CLICK_SLOP) return;
          if (!((_a2 = registry.get(id)) == null ? void 0 : _a2.selfCollapsed)) return;
          setPanelCollapsed(id, false);
        };
        window.addEventListener("pointerup", onUp);
      });
    }
    function wireHeaderDrag(header, panel) {
      header.addEventListener("pointerdown", (e) => startPanelDrag(e, panel));
      panel.addEventListener("pointerdown", (e) => {
        var _a;
        const id = panel.dataset.brxId;
        if (!id || !((_a = registry.get(id)) == null ? void 0 : _a.selfCollapsed)) return;
        if (header.contains(e.target)) return;
        startPanelDrag(e, panel);
      });
    }
    function startPanelDrag(e, panel) {
      if (e.button !== 0) return;
      if (isInteractiveTarget(e.target)) return;
      const startX = e.clientX;
      const startY = e.clientY;
      let started = false;
      let ghost = null;
      let placeholder = null;
      let target = resolveDropTarget(startX, startY, panel);
      const moveGhost = (ev) => {
        if (ghost) ghost.style.transform = "translate(" + (ev.clientX + 12) + "px," + (ev.clientY + 12) + "px)";
      };
      const begin = () => {
        var _a, _b;
        started = true;
        document.documentElement.classList.add(DRAG_ACTIVE_CLASS);
        try {
          (_a = window.getSelection()) == null ? void 0 : _a.removeAllRanges();
        } catch (e2) {
        }
        ghost = document.createElement("div");
        ghost.className = GHOST_CLASS;
        const titleEl = panel.querySelector("." + PANEL_TITLE_CLASS);
        const headEl = panel.querySelector("." + PANEL_HEADER_CLASS);
        ghost.textContent = ((titleEl == null ? void 0 : titleEl.textContent) || (headEl == null ? void 0 : headEl.textContent) || "Panel").trim().slice(0, 28) || "Panel";
        document.body.appendChild(ghost);
        panel.classList.add(DRAGGING_CLASS);
        placeholder = document.createElement("div");
        placeholder.className = PLACEHOLDER_CLASS;
        permittedPositions((_b = entryForEl(panel)) == null ? void 0 : _b.allowed).forEach((pos) => {
          const d = docks.get(pos) || ensureDock(pos, {});
          d.el.classList.add(DOCK_DRAG_CLASS);
          if (d.collapsed) d.el.removeAttribute("data-collapsed");
        });
      };
      const onMove = (ev) => {
        if (!started) {
          if (Math.abs(ev.clientX - startX) < 4 && Math.abs(ev.clientY - startY) < 4) return;
          begin();
        }
        moveGhost(ev);
        target = resolveDropTarget(ev.clientX, ev.clientY, panel);
        reflowDragPreview(placeholder, panel, target);
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        document.documentElement.classList.remove(DRAG_ACTIVE_CLASS);
        if (!started) return;
        if (ghost == null ? void 0 : ghost.parentElement) ghost.remove();
        if (placeholder == null ? void 0 : placeholder.parentElement) placeholder.remove();
        docks.forEach((d) => {
          d.el.style.display = "";
          d.el.classList.remove(DOCK_DRAG_CLASS);
          if (d.collapsed) d.el.setAttribute("data-collapsed", "true");
        });
        panel.classList.remove(DRAGGING_CLASS);
        const dropDock = docks.get(target.position);
        if (dropDock == null ? void 0 : dropDock.collapsed) setDockCollapsed(dropDock, false);
        movePanelTo(panel, target.position, target.index);
        ALL_POSITIONS.forEach((pos) => cleanupDock(pos));
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    }
    function createBar(state) {
      const DRAG_THRESHOLD = 3;
      const bar = document.createElement("div");
      bar.className = BAR_CLASS;
      bar.setAttribute("role", "button");
      bar.setAttribute("tabindex", "0");
      bar.setAttribute("aria-label", "Collapse / expand panel (drag to resize)");
      attachTip(bar, () => state.collapsed ? labels.clickExpand : state.resizeLocked ? labels.clickCollapse : labels.dragResizeClickCollapse, tipSideFor(state.position));
      const chevron = document.createElement("span");
      chevron.className = CHEVRON_CLASS;
      bar.appendChild(chevron);
      state.chevron = chevron;
      updateChevron(state);
      let startCoord = 0;
      let startH = 0;
      let active = false;
      let moved = false;
      const side = SIDE(state.position);
      const coordOf = (e) => side ? e.clientX : e.clientY;
      const deltaFor = (c) => state.position === "bottom" || state.position === "right" ? startCoord - c : c - startCoord;
      const onMove = (e) => {
        if (!active || state.collapsed) return;
        const delta = deltaFor(coordOf(e));
        if (!moved && Math.abs(delta) < DRAG_THRESHOLD) return;
        moved = true;
        setDockHeight(state, startH + delta);
      };
      const onUp = (e) => {
        var _a;
        if (!active) return;
        active = false;
        (_a = bar.releasePointerCapture) == null ? void 0 : _a.call(bar, e.pointerId);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        if (moved) {
          persistDock(state.position, { height: state.height });
          emitChange();
        } else {
          setDockCollapsed(state, !state.collapsed);
        }
      };
      bar.addEventListener("pointerdown", (e) => {
        var _a;
        if (e.button !== 0) return;
        e.preventDefault();
        active = true;
        moved = false;
        startCoord = coordOf(e);
        if (state.resizeLocked) {
          window.addEventListener("pointerup", onUp);
          return;
        }
        startH = state.height;
        (_a = bar.setPointerCapture) == null ? void 0 : _a.call(bar, e.pointerId);
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });
      bar.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setDockCollapsed(state, !state.collapsed);
        }
      });
      return bar;
    }
    function clampHeight(state, px) {
      const preview = getPreview();
      const extent = preview ? SIDE(state.position) ? preview.clientWidth : preview.clientHeight : 0;
      const ceiling = state.max === Infinity ? preview ? Math.round(extent * 0.85) : px : state.max;
      return Math.max(state.min, Math.min(px, ceiling));
    }
    function setDockHeight(state, px) {
      state.height = clampHeight(state, px);
      if (!state.collapsed) applyRowHeights(state);
      scheduleBricksPreviewCorrection();
    }
    function applyCollapsedDom(state) {
      if (state.collapsed) {
        state.el.setAttribute("data-collapsed", "true");
      } else {
        state.el.removeAttribute("data-collapsed");
        applyRowHeights(state);
      }
      updateChevron(state);
    }
    function entryForEl(el) {
      let found;
      registry.forEach((e) => {
        if (e.el === el) found = e;
      });
      return found;
    }
    function notifyDockCollapse(state, collapsed) {
      rowPanels(state).forEach((el) => {
        var _a, _b;
        try {
          (_b = (_a = entryForEl(el)) == null ? void 0 : _a.onCollapse) == null ? void 0 : _b.call(_a, collapsed);
        } catch (e) {
        }
      });
    }
    function setDockCollapsed(state, collapsed) {
      if (state.collapsed === collapsed) return;
      state.collapsed = collapsed;
      applyCollapsedDom(state);
      persistDock(state.position, { collapsed });
      notifyDockCollapse(state, collapsed);
      emitChange();
    }
    function setPanelHidden(dock, panel, hidden) {
      panel.style.display = hidden ? "none" : "";
      repackRows(dock);
      const anyVisible = visibleRowPanels(dock).length > 0;
      dock.el.style.display = anyVisible ? "" : "none";
      if (panel.dataset.brxId) persistPanel(panel.dataset.brxId, { hidden });
      enforceAccordion(dock.position);
      emitChange();
    }
    function ensureDock(position, opts) {
      var _a, _b, _c;
      const existing = docks.get(position);
      if (existing) return existing;
      const preview = getPreview();
      const wrapper = getWrapper();
      const el = document.createElement("div");
      el.className = DOCK_CLASS;
      el.setAttribute("data-position", position);
      if (position === "top") preview.insertBefore(el, wrapper);
      else preview.insertBefore(el, wrapper.nextSibling);
      const rowsEl = document.createElement("div");
      rowsEl.className = ROWS_CLASS;
      const saved = loadLayout().docks[position] || {};
      const height = typeof saved.height === "number" ? saved.height : (_a = opts.defaultHeight) != null ? _a : DEFAULT_HEIGHT;
      const collapsed = typeof saved.collapsed === "boolean" ? saved.collapsed : !!opts.defaultCollapsed;
      const state = {
        el,
        bar: null,
        chevron: null,
        rowsEl,
        position,
        height,
        collapsed,
        min: (_b = opts.minHeight) != null ? _b : DEFAULT_MIN,
        max: (_c = opts.maxHeight) != null ? _c : Infinity,
        resizable: opts.resizable !== false
      };
      if (state.resizable) state.bar = createBar(state);
      if (position === "top" || position === "left") {
        el.appendChild(rowsEl);
        if (state.bar) el.appendChild(state.bar);
      } else {
        if (state.bar) el.appendChild(state.bar);
        el.appendChild(rowsEl);
      }
      applyCollapsedDom(state);
      docks.set(position, state);
      return state;
    }
    function cleanupDock(position) {
      const state = docks.get(position);
      if (!state) return;
      if (rowPanels(state).length > 0) return;
      if (registry.size > 0) return;
      docks.forEach((d) => d.el.remove());
      docks.clear();
    }
    function syncBarResizeAffordance() {
      docks.forEach((dock) => {
        var _a;
        if (!dock.bar) return;
        const panels = visibleRowPanels(dock);
        const lone = panels.length === 1 ? panels[0] : null;
        const loneId = lone == null ? void 0 : lone.dataset.brxId;
        const locked = !!(loneId && ((_a = registry.get(loneId)) == null ? void 0 : _a.selfCollapsed));
        if (!!dock.resizeLocked === locked) return;
        dock.resizeLocked = locked;
        if (locked) dock.bar.setAttribute("data-brx-fixed", "true");
        else dock.bar.removeAttribute("data-brx-fixed");
        dock.bar.setAttribute(
          "aria-label",
          locked ? "Collapse / expand panel" : "Collapse / expand panel (drag to resize)"
        );
      });
    }
    function syncDividerAffordance() {
      docks.forEach((dock) => {
        const dividers = dock.rowsEl.querySelectorAll("." + DIVIDER_CLASS);
        for (let i = 0; i < dividers.length; i++) {
          const d = dividers[i];
          const sides = [d.previousElementSibling, d.nextElementSibling];
          const dead = sides.some((el) => {
            var _a, _b;
            const id = (_a = el == null ? void 0 : el.dataset) == null ? void 0 : _a.brxId;
            return !!(id && ((_b = registry.get(id)) == null ? void 0 : _b.selfCollapsed));
          });
          if (dead) d.setAttribute("data-brx-fixed", "true");
          else d.removeAttribute("data-brx-fixed");
        }
      });
    }
    function emitChange() {
      syncDividerAffordance();
      syncBarResizeAffordance();
      scheduleBricksPreviewCorrection();
      if (!listeners.size) return;
      const snapshot = list();
      listeners.forEach((cb) => {
        try {
          cb(snapshot);
        } catch (e) {
        }
      });
    }
    function emitAdd(id) {
      if (!addListeners.size) return;
      const info = list().find((p) => p.id === id);
      if (!info) return;
      addListeners.forEach((cb) => {
        try {
          cb(info);
        } catch (e) {
        }
      });
    }
    function emitRemove(id) {
      if (!removeListeners.size) return;
      removeListeners.forEach((cb) => {
        try {
          cb({ id });
        } catch (e) {
        }
      });
    }
    function register(el, opts) {
      var _a, _b, _c;
      if (!el) return null;
      const o = opts || {};
      ensureStylesheet();
      if (!getWrapper() || !getPreview()) return null;
      const id = o.id || "brx-panel-" + ++seq;
      const persisted = o.id ? loadLayout().panels[id] : void 0;
      const allowed = o.allowedPositions;
      const want = (persisted == null ? void 0 : persisted.position) || o.position || "bottom";
      const position = resolvePosition(want, allowed);
      const dock = ensureDock(position, o);
      if (o.id) el.dataset.brxId = id;
      dock.rowsEl.appendChild(el);
      el.setAttribute("data-brx-panel", dock.position);
      if (persisted && persisted.width != null) {
        el.dataset.brxWidth = String(persisted.width);
      } else {
        rowPanels(dock).forEach((p) => {
          delete p.dataset.brxWidth;
          if (p.dataset.brxId) persistPanel(p.dataset.brxId, { width: void 0 });
        });
      }
      repackRows(dock);
      const entry = {
        el,
        position: dock.position,
        allowed,
        onCollapse: o.onCollapseChange,
        title: o.title,
        // Restore the panel's own collapse state before its toggle is built,
        // so the arrow is pointing the right way on the very first paint.
        selfCollapsed: (_a = persisted == null ? void 0 : persisted.selfCollapsed) != null ? _a : !!o.defaultPanelCollapsed
      };
      registry.set(id, entry);
      if (entry.selfCollapsed) el.classList.add(PANEL_SELF_COLLAPSED_CLASS);
      attachPanelToggle(entry);
      if (entry.selfCollapsed) repackRows(dock);
      if (o.id) {
        const layout = loadLayout().panels;
        let order = (_b = layout[id]) == null ? void 0 : _b.order;
        if (order == null) {
          let maxOrder = -1;
          rowPanels(dock).forEach((p) => {
            var _a2;
            const pid = p.dataset.brxId;
            if (!pid || pid === id) return;
            const po = (_a2 = layout[pid]) == null ? void 0 : _a2.order;
            if (typeof po === "number" && po > maxOrder) maxOrder = po;
          });
          order = maxOrder + 1;
        }
        const w = el.dataset.brxWidth ? parseFloat(el.dataset.brxWidth) : void 0;
        persistPanel(id, { position: dock.position, order, width: w });
      }
      if (o.id && (persisted == null ? void 0 : persisted.hidden)) {
        setPanelHidden(dock, el, true);
      }
      (_c = o.onCollapseChange) == null ? void 0 : _c.call(o, dock.collapsed);
      enforceAccordion(dock.position);
      emitAdd(id);
      emitChange();
      const curDock = () => docks.get(el.getAttribute("data-brx-panel")) || dock;
      return {
        id,
        get position() {
          return el.getAttribute("data-brx-panel") || dock.position;
        },
        unregister: () => unregister(id),
        setHeight: (px) => {
          const d = curDock();
          setDockHeight(d, px);
          persistDock(d.position, { height: d.height });
        },
        setCollapsed: (c) => setDockCollapsed(curDock(), c),
        isCollapsed: () => curDock().collapsed,
        setPanelCollapsed: (c) => setPanelCollapsed(id, c),
        isPanelCollapsed: () => {
          var _a2;
          return !!((_a2 = registry.get(id)) == null ? void 0 : _a2.selfCollapsed);
        },
        setHidden: (h) => setPanelHidden(curDock(), el, h),
        getHeight: () => curDock().el.offsetHeight
      };
    }
    function unregister(idOrEl) {
      let id = null;
      if (typeof idOrEl === "string") {
        id = idOrEl;
      } else {
        registry.forEach((entry2, key) => {
          if (entry2.el === idOrEl) id = key;
        });
      }
      if (id == null || !registry.has(id)) return;
      const entry = registry.get(id);
      entry.el.removeAttribute("data-brx-panel");
      const host = entry.el.parentElement;
      if (host && (host.classList.contains(ROW_CLASS) || host.classList.contains(ROWS_CLASS))) {
        host.removeChild(entry.el);
      }
      registry.delete(id);
      const dock = docks.get(entry.position);
      if (dock) {
        repackRows(dock);
        saveDockLayout(dock);
      }
      cleanupDock(entry.position);
      enforceAccordion(entry.position);
      emitRemove(id);
      emitChange();
    }
    function resolveId(idOrEl) {
      if (typeof idOrEl === "string") return registry.has(idOrEl) ? idOrEl : null;
      let found = null;
      registry.forEach((entry, key) => {
        if (entry.el === idOrEl) found = key;
      });
      return found;
    }
    function panelTitle(entry, id) {
      var _a, _b;
      if (entry.title) return entry.title;
      const titleEl = entry.el.querySelector("." + PANEL_TITLE_CLASS);
      const fromTitle = (_a = titleEl == null ? void 0 : titleEl.textContent) == null ? void 0 : _a.trim();
      if (fromTitle) return fromTitle;
      const headEl = entry.el.querySelector("." + PANEL_HEADER_CLASS);
      const fromHead = (_b = headEl == null ? void 0 : headEl.textContent) == null ? void 0 : _b.trim();
      return fromHead || id;
    }
    function list() {
      const out = [];
      registry.forEach((entry, id) => {
        const dock = docks.get(entry.position);
        out.push({
          id,
          el: entry.el,
          position: entry.position,
          height: entry.el.offsetHeight,
          collapsed: !!(dock == null ? void 0 : dock.collapsed),
          panelCollapsed: !!entry.selfCollapsed,
          hidden: entry.el.style.display === "none",
          title: panelTitle(entry, id)
        });
      });
      return out;
    }
    function setHidden(idOrEl, hidden) {
      const id = resolveId(idOrEl);
      if (id == null) return;
      const entry = registry.get(id);
      const dock = docks.get(entry.position);
      if (dock) setPanelHidden(dock, entry.el, hidden);
    }
    function isHidden(idOrEl) {
      const id = resolveId(idOrEl);
      if (id == null) return false;
      return registry.get(id).el.style.display === "none";
    }
    function on(event, cb) {
      if (typeof cb !== "function") return () => void 0;
      if (event === "add") {
        const c = cb;
        addListeners.add(c);
        return () => addListeners.delete(c);
      }
      if (event === "remove") {
        const c = cb;
        removeListeners.add(c);
        return () => removeListeners.delete(c);
      }
      if (event === "change") {
        const c = cb;
        listeners.add(c);
        return () => listeners.delete(c);
      }
      return () => void 0;
    }
    function recalc() {
      ensureStylesheet();
    }
    function setContent(host, content) {
      if (content == null) return;
      if (typeof content === "string") host.innerHTML = content;
      else host.appendChild(content);
    }
    function create(opts) {
      var _a;
      const o = opts || {};
      ensureStylesheet();
      const el = document.createElement("div");
      el.className = PANEL_CLASS + (o.className ? " " + o.className : "");
      const header = document.createElement("div");
      header.className = PANEL_HEADER_CLASS;
      if (o.header != null) {
        setContent(header, o.header);
      }
      let closeBtn = null;
      const showClose = (_a = o.closable) != null ? _a : typeof o.onClose === "function";
      if (showClose) {
        closeBtn = document.createElement("button");
        closeBtn.className = PANEL_CLOSE_CLASS;
        closeBtn.type = "button";
        closeBtn.setAttribute("aria-label", "Close panel");
        closeBtn.textContent = "\u2715";
        header.appendChild(closeBtn);
      }
      const body = document.createElement("div");
      body.className = PANEL_BODY_CLASS + (o.flushBody ? " " + PANEL_BODY_CLASS + "--flush" : "");
      setContent(body, o.body);
      let footer = null;
      if (o.footer != null) {
        footer = document.createElement("div");
        footer.className = PANEL_FOOTER_CLASS;
        setContent(footer, o.footer);
      }
      el.appendChild(header);
      el.appendChild(body);
      if (footer) el.appendChild(footer);
      const handle = register(el, o);
      wireHeaderDrag(header, el);
      wireCollapsedClickToExpand(el);
      if (closeBtn) {
        const closeMode = o.closeMode === "destroy" ? "destroy" : "hide";
        closeBtn.addEventListener("click", () => {
          var _a2;
          try {
            (_a2 = o.onClose) == null ? void 0 : _a2.call(o);
          } finally {
            if (closeMode === "destroy") {
              handle == null ? void 0 : handle.unregister();
              el.remove();
            } else {
              handle == null ? void 0 : handle.setHidden(true);
            }
          }
        });
      }
      return { handle, el, header, body, footer };
    }
    function setEnabledPositions(positions) {
      const next = ALL_POSITIONS.filter((p) => positions.includes(p));
      enabledPositions = next.length ? next : ["bottom"];
      registry.forEach((entry) => {
        const dest = resolvePosition(entry.position, entry.allowed);
        if (dest !== entry.position) {
          const destDock = docks.get(dest) || ensureDock(dest, {});
          movePanelTo(entry.el, dest, orderedVisiblePanels(destDock).length);
        }
      });
      ALL_POSITIONS.forEach((p) => {
        if (enabledPositions.includes(p)) return;
        const d = docks.get(p);
        if (d && rowPanels(d).length === 0) {
          d.el.remove();
          docks.delete(p);
        }
      });
      emitChange();
    }
    const api = { register, create, unregister, setHidden, isHidden, setPanelCollapsed, isPanelCollapsed, setAccordionMode, isAccordionMode, setDockAutoCollapse, isDockAutoCollapse, setEnabledPositions, recalc, list, on, version: VERSION, setLabels };
    window.BRX_Common = window.BRX_Common || {};
    window.BRX_Common.panels = api;
    window.BRX_Common.tooltip = { attach: attachTip };
    const runReady = (cb) => {
      try {
        cb(api);
      } catch (e) {
        console.error("[brx-common] onReady callback failed", e);
      }
    };
    let ready = false;
    const pendingReady = [];
    const scheduleReady = (cb) => {
      if (ready) runReady(cb);
      else pendingReady.push(cb);
    };
    const fireReady = () => {
      if (ready) return;
      ready = true;
      pendingReady.splice(0).forEach(runReady);
      try {
        window.dispatchEvent(new CustomEvent(BRX_COMMON_READY_EVENT, { detail: { version: VERSION } }));
      } catch (e) {
      }
    };
    const bc = window.BRX_Common;
    const queued = Array.isArray(bc.onReady) ? bc.onReady.slice() : [];
    bc.onReady = { push: (cb) => scheduleReady(cb) };
    queued.forEach(scheduleReady);
    if (getWrapper()) {
      ensureStylesheet();
      fireReady();
    } else if (typeof MutationObserver !== "undefined") {
      const boot = new MutationObserver(() => {
        if (getWrapper()) {
          boot.disconnect();
          ensureStylesheet();
          fireReady();
        }
      });
      boot.observe(document.documentElement, { childList: true, subtree: true });
    } else {
      fireReady();
    }
  })();
})();
